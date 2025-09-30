import axios from 'axios'; import { getConfig } from './configStore.js';
export async function postEphemeral(channel, user, text){
  const cfg = await getConfig(['slack_bot_token']); const token = cfg.slack_bot_token;
  if (!token) return false;
  await axios.post('https://slack.com/api/chat.postEphemeral',
    { channel, user, text },
    { headers: { Authorization: `Bearer ${token}`, 'Content-Type':'application/json' } }
  );
  return true;
}
export async function postMessage(channel, text, blocks=null){
  const cfg = await getConfig(['slack_bot_token']); const token = cfg.slack_bot_token;
  if (!token) return false;
  await axios.post('https://slack.com/api/chat.postMessage',
    { channel, text, blocks: blocks||undefined },
    { headers: { Authorization: `Bearer ${token}`, 'Content-Type':'application/json' } }
  );
  return true;
}
