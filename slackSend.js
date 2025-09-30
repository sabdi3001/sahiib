import axios from 'axios'; import { getConfig } from './configStore.js';
export async function sendApprovalCard(ap){ const cfg=await getConfig(['slack_webhook']); const hook=cfg.slack_webhook; if(!hook) return false; const blocks=[
  { type:'section', text:{ type:'mrkdwn', text:`*Approval* #${ap.id}\nSeverity: *${(ap.severity||'info').toUpperCase()}*\n${ap.reason||''}` } },
  { type:'actions', block_id:'ap_actions', elements:[
    { type:'button', text:{type:'plain_text',text:'Approve'}, style:'primary', value:`${ap.id}|approve`, action_id:'approve' },
    { type:'button', text:{type:'plain_text',text:'Deny'}, style:'danger', value:`${ap.id}|deny`, action_id:'deny' },
    { type:'button', text:{type:'plain_text',text:'Retry'}, value:`${ap.id}|retry`, action_id:'retry' }
  ]}
]; await axios.post(hook,{ text:`Approval #${ap.id}`, blocks, callback_id:'approval_flow' }); return true; }
