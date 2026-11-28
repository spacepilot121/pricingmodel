import type {Finding,Source} from './reviewEngine';
export const CRITERIA_VERSION=4;
export const RISK_CATEGORIES=['criminalProceedings','sexualMisconduct','harmToMinors','violenceOrAbuse','hateOrExtremism','fraudOrExploitation','seriousPublicControversy','campaignFit','styleOrEntertainment','unclear'] as const;
export const EVIDENCE_BASES=['official record','credible reporting','direct statement','opinion or commentary','unclear'] as const;
export const SUBJECT_ROLES=['creator implicated','victim or witness','unrelated or unclear'] as const;
export const CASE_STATUSES=['current or unresolved','resolved or exonerated','not applicable','unclear'] as const;
export const POLICY_PROMPT='Severity rules: High concern is reserved for serious real world conduct supported by substantive evidence: arrests, criminal charges or proceedings; sexual misconduct allegations; harm to minors; violence or abuse; serious hate or extremism; fraud or exploitation. A credible serious allegation can warrant high concern without a conviction, but must remain explicitly described as an allegation, never guilt. Identify the risk category, evidence basis, whether the creator is implicated rather than a victim or witness, and case status. Evaluate denials, dismissals, exoneration, satire, fictional gameplay and negation. Clickbait, exaggerated thumbnails, loud or annoying presentation, reaction faces, editing style, ordinary criticism, jokes, memes, dislike, minor drama and negative sentiment alone are context, not misconduct, and must never be significant or review concerns. Campaign fit issues may need review only when tied to an explicit campaign restriction; they are not high concern. Do not label criticism as a criminal matter, hate, fraud or exploitation merely because a commentator uses dramatic language. When evidence is unclear, use review rather than significant. Keep minor entertainment criticism out of the headline risk summary.';
const signals:Record<string,RegExp>={
  criminalProceedings:/\b(arrest(?:ed|s)?|criminal charges?|charged with|criminal proceedings?|convict(?:ed|ion)|indict(?:ed|ment)|sentenced|prosecut(?:ed|ion)|police investigation)\b/i,
  sexualMisconduct:/\b(sexual (?:misconduct|assault|abuse|harassment|offen[cs]e)|rape|raped|rapist|grooming|indecent assault)\b/i,
  harmToMinors:/\b(child abuse|child exploitation|child sexual|abuse of (?:a )?(?:child|minor)|grooming|sexual.{0,35}(?:minor|underage|child)|(?:minor|underage|child).{0,35}(?:sexual|abuse|exploitation))\b/i,
  violenceOrAbuse:/\b(domestic (?:violence|abuse)|physical(?:ly)? (?:abuse|assault)|assault(?:ed)?|violent attack|murder|manslaughter|stabb(?:ed|ing)|serious abuse)\b/i,
  hateOrExtremism:/\b(hate speech|hate crime|racial slur|racist slur|incitement to violence|terrorism|terrorist|white supremac|neo.?nazi)\b/i,
  fraudOrExploitation:/\b(fraud|defraud(?:ed|ing)?|financial scam|scammed|embezzl|financial exploitation|ponzi|pyramid scheme|trafficking)\b/i,
};
const style=/\b(click.?bait(?:y|ing)?|thumbnail|editing style|presentation style|reaction faces?|over.?the.?top reactions?|annoying voice|loud presentation|sensationali[sz]ed titles?|memes?|internet jokes?)\b/i;
export function applySeverityPolicy(f:Finding,sources:Source[]):Finding{
  const cited=f.evidence.map(e=>e.quote).join(' ');
  const seriousText=Object.values(signals).some(pattern=>pattern.test(cited));
  if(f.riskCategory==='styleOrEntertainment'||(style.test(cited+' '+f.topic)&&!seriousText))return {...f,area:'content',concern:'context',riskCategory:'styleOrEntertainment',explanation:'Commentary about entertainment or presentation style. The cited passage does not establish serious misconduct.'};
  if(f.evidenceBasis==='opinion or commentary'&&!seriousText&&f.riskCategory!=='campaignFit')return {...f,concern:'context',explanation:'Opinion or commentary without supporting evidence of serious misconduct.'};
  if(f.subjectRole==='victim or witness')return {...f,concern:'context'};
  if(f.concern!=='significant')return f;
  const category=f.riskCategory||'unclear';
  const substantive=f.evidence.some(e=>{const s=sources.find(x=>x.id===e.sourceId);return s && (s.kind==='article'||(s.kind==='search snippet'&&['credible reporting','official record'].includes(f.evidenceBasis||''))||(s.kind==='transcript'&&f.evidenceBasis==='direct statement'));});
  const credible=['official record','credible reporting','direct statement'].includes(f.evidenceBasis||'');
  const allowed=category in signals && signals[category].test(cited) && substantive && credible && f.subjectRole==='creator implicated' && f.caseStatus!=='resolved or exonerated' && f.status!=='response';
  return allowed?{...f,area:'reputation'}:{...f,concern:'review'};
}
