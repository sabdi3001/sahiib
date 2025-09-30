/**
 * Role-specific KPIs with targets and scoring.
 * Each KPI: { key, name, target, direction: '>=', '<=', '==', weight }
 */
export const ROLE_KPIS = {
  'company_head': [
    { key:'sla_compliance', name:'Cross-agent SLA compliance (%)', target: 95, direction: '>=', weight: 0.35 },
    { key:'automation_coverage', name:'Automation coverage (%)', target: 85, direction: '>=', weight: 0.35 },
    { key:'critical_response_time', name:'Critical decision time (min)', target: 5, direction: '<=', weight: 0.30 }
  ],
  'senior_dev': [
    { key:'defect_density', name:'Defect density (per KLoC)', target: 0.5, direction: '<=', weight: 0.30 },
    { key:'escaped_defects', name:'Escaped defects (critical)', target: 0, direction: '<=', weight: 0.25 },
    { key:'delivery_on_time', name:'On-time delivery (%)', target: 90, direction: '>=', weight: 0.25 },
    { key:'review_quality', name:'Code review quality score', target: 4.0, direction: '>=', weight: 0.20 }
  ],
  'tester': [
    { key:'coverage', name:'Test coverage (%)', target: 80, direction: '>=', weight: 0.30 },
    { key:'defect_detection_rate', name:'Defect detection rate (%)', target: 85, direction: '>=', weight: 0.30 },
    { key:'escaped_defects', name:'Escaped defects (sev1/2)', target: 0, direction: '<=', weight: 0.25 },
    { key:'pipeline_reliability', name:'CI pipeline pass rate (%)', target: 95, direction: '>=', weight: 0.15 }
  ],
  'performance_tester': [
    { key:'p95_latency', name:'p95 latency (ms)', target: 300, direction: '<=', weight: 0.4 },
    { key:'throughput', name:'Throughput at peak (req/s)', target: 1000, direction: '>=', weight: 0.3 },
    { key:'bottleneck_detection', name:'Bottlenecks detected & fixed', target: 1, direction: '>=', weight: 0.3 }
  ],
  'security_tester': [
    { key:'critical_vulns_caught', name:'Critical vulns caught pre-prod', target: 100, direction: '>=', weight: 0.5 },
    { key:'false_negatives', name:'False negatives (critical)', target: 0, direction: '<=', weight: 0.3 },
    { key:'coverage', name:'OWASP scenario coverage (%)', target: 85, direction: '>=', weight: 0.2 }
  ],
  'api_agent': [
    { key:'job_success', name:'Job success rate (%)', target: 98, direction: '>=', weight: 0.5 },
    { key:'latency', name:'Avg job latency (s)', target: 5, direction: '<=', weight: 0.3 },
    { key:'data_accuracy', name:'Data accuracy (%)', target: 99, direction: '>=', weight: 0.2 }
  ],
  'web_agent': [
    { key:'task_success', name:'Web task success (%)', target: 95, direction: '>=', weight: 0.5 },
    { key:'breakage_rate', name:'Breakage on DOM changes (%)', target: 5, direction: '<=', weight: 0.3 },
    { key:'time_saved', name:'Time saved vs manual (%)', target: 70, direction: '>=', weight: 0.2 }
  ],
  'remote_ops': [
    { key:'script_success', name:'Remote script success (%)', target: 98, direction: '>=', weight: 0.5 },
    { key:'mttr', name:'Mean time to restore (min)', target: 15, direction: '<=', weight: 0.3 },
    { key:'change_failure', name:'Change failure rate (%)', target: 5, direction: '<=', weight: 0.2 }
  ],
  'customer_service': [
    { key:'csat', name:'CSAT (%)', target: 85, direction: '>=', weight: 0.30 },
    { key:'first_response', name:'First response time (sec)', target: 15, direction: '<=', weight: 0.20 },
    { key:'resolution_time', name:'Avg resolution time (min)', target: 15, direction: '<=', weight: 0.20 },
    { key:'fcr', name:'First contact resolution (%)', target: 70, direction: '>=', weight: 0.15 },
    { key:'tone_quality', name:'Tone/helpfulness score', target: 4.2, direction: '>=', weight: 0.15 }
  ]
};

export function scoreMetric(value, target, direction){
  if (value == null) return 0.5; // neutral if missing
  if (direction === '>=' ) return Math.min(1, Math.max(0, value/target));
  if (direction === '<=' ) return Math.min(1, Math.max(0, target/max(0.0001, value)));
  if (direction === '==' ) return value === target ? 1 : 0;
  return 0.5;
}

export function toFivePoint(score){
  // Map 0..1 to 1..5 with industry style bands
  if (score >= 0.9) return 5;
  if (score >= 0.75) return 4;
  if (score >= 0.55) return 3;
  if (score >= 0.35) return 2;
  return 1;
}

function max(a,b){ return a>b?a:b }
