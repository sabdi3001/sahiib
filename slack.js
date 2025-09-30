import express from 'express';
import pool from '../db.js';
import { verifySlackRequest } from '../services/slackVerify.js';
import { notifySlackLevel } from '../services/notifications.js';
import { postEphemeral } from '../services/slackApi.js';

const router = express.Router();

function parseFormBody(raw){
  // Slack sends x-www-form-urlencoded
  const out = {}; (decodeURIComponent(raw||'').split('&')||[]).forEach(kv=>{
    const i = kv.indexOf('='); if (i<0) return;
    const k = kv.slice(0,i); const v = kv.slice(i+1);
    out[k] = v;
  });
  return out;
}

// Slash commands
router.post('/commands', async (req,res)=>{
  const raw = req.body instanceof Buffer ? req.body.toString('utf8') : (req.rawBody || '');
  const ok = await verifySlackRequest(req, raw); if(!ok) return res.status(401).send('bad signature');
  const form = parseFormBody(raw);
  const user_id = form.user_id; const channel_id = form.channel_id;
  const text = (form.text||'').trim();
  const [cmd, arg1, arg2] = text.split(/\s+/);
  let reply = ':white_check_mark: ARP online.';

  if (!cmd || cmd==='status'){
    const { rows } = await pool.query("select count(*)::int as pending from approvals where status='pending'");
    reply = `ARP status: *healthy* | Pending approvals: *${rows[0]?.pending||0}*`;
  } else if (cmd==='queue'){
    const { rows } = await pool.query("select id,severity,reason from approvals where status='pending' order by created_at asc limit 10");
    if (!rows.length) reply = 'No pending approvals.';
    else reply = rows.map(r=>`#${r.id} – ${r.severity.toUpperCase()} – ${r.reason||''}`).join('\n');
  } else if (['approve','deny','retry'].includes(cmd)){
    const id = Number(arg1||0); if (!id) reply = 'Provide an approval id.';
    else { const status = cmd==='approve'?'approved':cmd==='deny'?'denied':'retry';
      await pool.query("update approvals set status=$1 where id=$2",[status,id]);
      reply = `Approval ${id} set to *${status}* by <@${user_id}>`;
    }
  } else {
    reply = 'Usage: /arp status | queue | approve <id> | deny <id> | retry <id>';
  }

  // Respond ephemeral directly
  return res.json({ response_type: 'ephemeral', text: reply });
});

// Interactive buttons
router.post('/interactive', async (req,res)=>{
  const raw = req.body instanceof Buffer ? req.body.toString('utf8') : (req.rawBody || '');
  const ok = await verifySlackRequest(req, raw); if(!ok) return res.status(401).send('bad signature');

  const payload = decodeURIComponent(String(raw||''));
  const body = payload.startsWith('payload=') ? JSON.parse(payload.slice(8)) : {};
  const action = body?.actions?.[0];
  const user = body?.user?.id || body?.user?.username || 'unknown';
  let respText = 'OK';

  if (action && body?.callback_id === 'approval_flow') {
    const [idS, decision] = String(action?.value||'').split('|');
    const id = Number(idS||0);
    if (id && ['approve','deny','retry'].includes(decision)) {
      const status = decision==='approve' ? 'approved' : decision==='deny' ? 'denied' : 'retry';
      await pool.query("update approvals set status=$1 where id=$2",[status,id]);
      respText = `Approval ${id} set to ${status} by <@${user}>`;
      await notifySlackLevel('info', respText);
      // Optionally poke the clicker with an ephemeral confirmation
      if (body.channel?.id && user) try{ await postEphemeral(body.channel.id, user, respText) } catch {}
    } else respText = 'Invalid action';
  }

  return res.json({ text: respText, replace_original: true });
});

// (optional) Events endpoint for future subscriptions
router.post('/events', async (req,res)=>{
  const raw = req.body instanceof Buffer ? req.body.toString('utf8') : (req.rawBody || '');
  const ok = await verifySlackRequest(req, raw); if(!ok) return res.status(401).send('bad signature');
  try {
    const evt = JSON.parse(raw);
    if (evt?.type === 'url_verification') return res.send(evt.challenge);
  } catch {}
  return res.json({ ok:true });
});

export default router;


import axios from 'axios';
import { setConfig, getConfig } from '../services/configStore.js';
import { putState, getState } from '../services/oauthState.js';

/** Begin Slack OAuth: constructs URL using DB config keys:
 *  - slack_client_id
 *  - public_base_url (e.g., https://arp-slack.example.com)
 */
router.get('/oauth/install', async (req,res)=>{
  const cfg = await getConfig(['slack_client_id','public_base_url']);
  const client_id = cfg.slack_client_id;
  const base = (cfg.public_base_url||'').replace(/\/$/, '');
  if (!client_id || !base) return res.status(400).send('Missing slack_client_id or public_base_url');
  const state = Math.random().toString(36).slice(2);
  putState(state, { ts: Date.now() }, 600);
  const redirect = encodeURIComponent(base + '/slack/oauth/callback');
  const scope = encodeURIComponent('commands,chat:write,chat:write.customize,chat:write.public,users:read,channels:read,groups:read,im:read,im:history');
  const url = `https://slack.com/oauth/v2/authorize?client_id=${client_id}&scope=${scope}&user_scope=&redirect_uri=${redirect}&state=${state}`;
  return res.redirect(url);
});

/** Slack OAuth callback: exchanges code for Bot token and stores in DB config keys:
 *  - slack_bot_token
 *  - slack_team (info)
 * Requires DB keys:
 *  - slack_client_id
 *  - slack_client_secret
 *  - public_base_url
 */
router.get('/oauth/callback', async (req,res)=>{
  try {
    const { code, state } = req.query||{};
    if (!code || !state) return res.status(400).send('Missing code/state');
    const ok = !!getState(state);
    if (!ok) return res.status(400).send('Invalid state');

    const cfg = await getConfig(['slack_client_id','slack_client_secret','public_base_url']);
    const client_id = cfg.slack_client_id, client_secret = cfg.slack_client_secret;
    const base = (cfg.public_base_url||'').replace(/\/$/, '');
    if (!client_id || !client_secret || !base) return res.status(400).send('Missing client credentials or public_base_url');

    const redirect_uri = base + '/slack/oauth/callback';
    const resp = await axios.post('https://slack.com/api/oauth.v2.access', null, {
      params: { client_id, client_secret, code, redirect_uri }
    });
    const data = resp.data||{};
    if (!data.ok) return res.status(400).send('Slack OAuth failed: '+(data.error||'unknown'));

    const bot_token = data.access_token;
    const team = data.team||{};
    // Persist
    await setConfig({ slack_bot_token: bot_token, slack_team: team });

    return res.send('Slack app installed. Bot token saved. You can close this window.');
  } catch (e){
    console.error(e);
    return res.status(500).send('OAuth error');
  }
});
