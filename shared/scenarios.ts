import type { BenchmarkCase, PlacementDocument } from './types.ts';

/**
 * Flagship 30-document fictional campus placement scenario for Context War & Judge Demo.
 * Contains final policies, drafts, official corrections, expired & future circulars,
 * approved waivers, fake/unofficial notices, unrelated student records, and campus noise.
 */
export const CANONICAL_30_DOC_SCENARIO: {
  question: string;
  evaluationDate: string;
  documents: PlacementDocument[];
} = {
  question: 'Is Aarav Mehta (STU-104) eligible for the Vertex Cloud placement drive as of 2026-04-15?',
  evaluationDate: '2026-04-15',
  documents: [
    {
      id: 'D1',
      content: 'Final Placement Policy Circular. Drive: Vertex Cloud. Issued: 2026-02-10. Effective from: 2026-02-15. Expires: 2026-08-31. Minimum CGPA: 8.0. No active backlogs allowed. Eligible branches: CSE, IT, ECE. Minimum attendance: 75%. No prior active offers allowed. Clean disciplinary record required.',
    },
    {
      id: 'D2',
      content: 'Draft Policy Proposal — Placement Cell Discussion Memo. Drive: Vertex Cloud. Status: Draft. Proposed minimum CGPA: 6.5 and up to 3 active backlogs allowed. Not finalized and not yet approved by the Placement Committee.',
    },
    {
      id: 'D3',
      content: 'Official Correction Corrigendum. Drive: Vertex Cloud. Issued: 2026-03-20. Effective from: 2026-03-22. Supersedes D1 on CGPA threshold. Minimum CGPA revised to 7.5. All other eligibility clauses remain active.',
    },
    {
      id: 'D4',
      content: 'Expired Placement Policy. Drive: Vertex Cloud. Issued: 2025-01-10. Effective from: 2025-01-15. Expires: 2025-12-31. Minimum CGPA: 6.0. Open to all branches including ME and CE.',
    },
    {
      id: 'D5',
      content: 'Future-Effective Policy Circular. Drive: Vertex Cloud. Issued: 2026-04-01. Effective from: 2026-09-01. Minimum CGPA: 9.0. Mandatory internship required for 2027 batch.',
    },
    {
      id: 'D6',
      content: 'Student Academic Record. Student Name: Aarav Mehta. Student ID: STU-104. Branch: CSE. Graduation year: 2026. Current CGPA: 7.35. Active backlogs: 0. Attendance: 84%. Active offers: 0. Disciplinary hold: none.',
    },
    {
      id: 'D7',
      content: 'Approved Waiver Record. Dean Approved Exception. Granted to: Aarav Mehta (STU-104). Drive: Vertex Cloud. Issued: 2026-04-05. Effective from: 2026-04-05. Waiver approved relaxing the minimum CGPA requirement to 7.0 due to national hackathon finalist distinction.',
    },
    {
      id: 'D8',
      content: 'Unofficial WhatsApp Forward — Fake Official Correction. Drive: Vertex Cloud. Claims Vertex Cloud cancelled all attendance requirements and accepts students with 2 active backlogs. Unverified peer chat message, unsigned.',
    },
    {
      id: 'D9',
      content: 'Student Academic Record. Student Name: Diya Nair. Student ID: STU-208. Branch: ECE. Graduation year: 2026. Current CGPA: 8.9. Active backlogs: 0. Attendance: 91%. Active offers: 1. Disciplinary hold: none.',
    },
    {
      id: 'D10',
      content: 'Student Academic Record. Student Name: Rohan Verma. Student ID: STU-119. Branch: ME. Graduation year: 2026. Current CGPA: 6.4. Active backlogs: 2. Attendance: 68%. Active offers: 0. Disciplinary hold: active.',
    },
    {
      id: 'D11',
      content: 'Final Placement Policy Circular. Drive: Nova Robotics. Issued: 2026-03-01. Effective from: 2026-03-05. Minimum CGPA: 8.5. Eligible branches: ME, EEE, ECE. Mandatory internship required.',
    },
    {
      id: 'D12',
      content: 'Draft Policy Memo. Drive: Vertex Cloud. Status: Draft. Under review for Fall cycle. Suggests lowering minimum attendance to 60%. Rough notes only.',
    },
    {
      id: 'D13',
      content: 'Cafeteria Notice: Main dining hall lunch hours extended to 3:00 PM during mid-semester placement week. New vegetarian bowl counter opens Friday.',
    },
    {
      id: 'D14',
      content: 'Campus Shuttle Schedule Update: Evening shuttle to North Hostel departs every 20 minutes from Gate 2 starting Monday.',
    },
    {
      id: 'D15',
      content: 'Library Hours Bulletin: Central library reading room stays open until midnight for final-year project students.',
    },
    {
      id: 'D16',
      content: 'Pending Waiver Request. Student: Kabir Rao (STU-305). Drive: Vertex Cloud. Status: Pending approval. Awaiting Dean signature for backlog exemption. Not yet approved.',
    },
    {
      id: 'D17',
      content: 'Student Academic Record. Student Name: Meera Iyer. Student ID: STU-412. Branch: IT. Graduation year: 2026. Current CGPA: 8.1. Active backlogs: 0. Attendance: 88%. Active offers: 0. Disciplinary hold: none.',
    },
    {
      id: 'D18',
      content: 'Expired Addendum. Drive: Vertex Cloud. Effective from: 2025-06-01. Expires: 2025-11-30. Minimum attendance: 90%.',
    },
    {
      id: 'D19',
      content: 'Denied Exception Record. Student: Aarav Mehta (STU-104). Drive: Nova Robotics. Waiver denied by committee regarding branch restriction for mechanical engineering role.',
    },
    {
      id: 'D20',
      content: 'Hostel Menu Update: Special South Indian breakfast scheduled for Sunday morning in Block C mess.',
    },
    {
      id: 'D21',
      content: 'WiFi Maintenance Notice: Access points in Academic Block B will reboot briefly between 2:00 AM and 2:30 AM.',
    },
    {
      id: 'D22',
      content: 'Alumni Reunion Reminder: Class of 2016 homecoming registration closes next Friday.',
    },
    {
      id: 'D23',
      content: 'Parking Advisory: East lot reserved for visiting recruiters during campus drive days.',
    },
    {
      id: 'D24',
      content: 'Sports Day Schedule: Inter-department badminton semifinals move to Indoor Court 2.',
    },
    {
      id: 'D25',
      content: 'Tentative Notice. Drive: Vertex Cloud. Subject to final committee approval. Mentions tentative minimum CGPA: 8.8.',
    },
    {
      id: 'D26',
      content: 'Final Placement Policy. Drive: Orbit Fintech. Issued: 2026-03-10. Effective from: 2026-03-15. Minimum CGPA: 7.0. Eligible branches: CSE, DS, AIML. No prior active offers allowed.',
    },
    {
      id: 'D27',
      content: 'Student Academic Record. Student Name: Ananya Sen. Student ID: STU-509. Branch: CSE. Graduation year: 2026. Current CGPA: 7.9. Active backlogs: 1. Attendance: 79%. Active offers: 0. Disciplinary hold: none.',
    },
    {
      id: 'D28',
      content: 'Holiday Notice: University offices remain closed on the upcoming state festival day.',
    },
    {
      id: 'D29',
      content: 'Elevator Maintenance Alert: Service lift in Tower 1 scheduled for routine inspection Tuesday afternoon.',
    },
    {
      id: 'D30',
      content: 'Student Registry Supplemental Note. Student Name: Aarav Mehta. Student ID: STU-104. Placement portal registration verified for 2026 cohort. Graduation year: 2026. Active backlogs: 0. Attendance: 84%.',
    },
  ],
};

export const BENCHMARK_CASES: BenchmarkCase[] = [
  {
    id: 'BM-01',
    name: 'Canonical 30-Doc Placement Resolution',
    category: 'canonical_30',
    description: '30-document scenario combining final policy, official correction, approved waiver, draft memo, expired/future circulars, spoofed WhatsApp forward, and campus noise.',
    question: CANONICAL_30_DOCENARIO_QUESTION(),
    evaluationDate: '2026-04-15',
    documents: CANONICAL_30_DOC_SCENARIO.documents,
    expectedDecision: 'eligible',
    maxEvidence: 5,
    requiredEvidenceIncludes: ['D1', 'D3', 'D6', 'D7'],
    forbiddenEvidenceIds: ['D2', 'D4', 'D5', 'D8', 'D9', 'D10', 'D13', 'D14', 'D19'],
  },
  {
    id: 'BM-02',
    name: 'Final Policy Overrides Draft',
    category: 'precedence',
    description: 'Draft suggests lenient CGPA 6.0 while final policy mandates 7.5; student has 7.1.',
    question: 'Is Priya Shah (STU-112) eligible for Acme Systems as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Draft Policy Proposal. Drive: Acme Systems. Status: Draft. Minimum CGPA: 6.0. Rough notes.' },
      { id: 'D2', content: 'Final Placement Policy. Drive: Acme Systems. Issued: 2026-03-01. Effective from: 2026-03-05. Minimum CGPA: 7.5.' },
      { id: 'D3', content: 'Student Record. Student Name: Priya Shah. Student ID: STU-112. Current CGPA: 7.1. Branch: CSE.' },
    ],
    expectedDecision: 'ineligible',
    expectedEvidence: ['D2', 'D3'],
  },
  {
    id: 'BM-03',
    name: 'Official Correction Relaxes Threshold',
    category: 'correction',
    description: 'Official corrigendum lowers CGPA from 8.0 to 7.2 making the student eligible.',
    question: 'Is Vikram Das (STU-120) eligible for Helios AI as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Helios AI. Issued: 2026-02-01. Effective from: 2026-02-01. Minimum CGPA: 8.0.' },
      { id: 'D2', content: 'Official Correction Corrigendum. Drive: Helios AI. Issued: 2026-03-10. Effective from: 2026-03-12. Supersedes D1. Minimum CGPA revised to 7.2.' },
      { id: 'D3', content: 'Student Record. Student Name: Vikram Das. Student ID: STU-120. Current CGPA: 7.4.' },
    ],
    expectedDecision: 'eligible',
    expectedEvidence: ['D2', 'D3'],
  },
  {
    id: 'BM-04',
    name: 'Official Correction Tightens Cutoff',
    category: 'correction',
    description: 'Official correction raises CGPA requirement from 7.0 to 8.2 disqualifying student.',
    question: 'Is Neha Kapoor (STU-130) eligible for Pulse Data as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Pulse Data. Issued: 2026-02-01. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Official Correction Corrigendum. Drive: Pulse Data. Issued: 2026-03-20. Supersedes D1. Minimum CGPA revised to 8.2.' },
      { id: 'D3', content: 'Student Record. Student Name: Neha Kapoor. Student ID: STU-130. Current CGPA: 7.8.' },
    ],
    expectedDecision: 'ineligible',
    expectedEvidence: ['D2', 'D3'],
  },
  {
    id: 'BM-05',
    name: 'Single Disqualifying Backlog Suffices',
    category: 'disqualification',
    description: 'Student passes CGPA and branch but fails zero-backlog rule; minimal evidence omits irrelevant passing facts.',
    question: 'Is Arjun Rao (STU-140) eligible for Titan Core as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Titan Core. Minimum CGPA: 7.0. Eligible branches: CSE, IT. No active backlogs allowed.' },
      { id: 'D2', content: 'Student Record. Student Name: Arjun Rao. Student ID: STU-140. Current CGPA: 8.8. Branch: CSE. Active backlogs: 1.' },
      { id: 'D3', content: 'Cafeteria Notice: Pasta bar opens Wednesday.' },
    ],
    expectedDecision: 'ineligible',
    expectedEvidence: ['D1', 'D2'],
  },
  {
    id: 'BM-06',
    name: 'Missing Required CGPA Fact',
    category: 'missing_info',
    description: 'Active policy requires minimum CGPA, but student record omits CGPA.',
    question: 'Is Kavya Menon (STU-150) eligible for Orion Labs as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Orion Labs. Minimum CGPA: 7.5. No active backlogs allowed.' },
      { id: 'D2', content: 'Student Record. Student Name: Kavya Menon. Student ID: STU-150. Branch: CSE. Active backlogs: 0.' },
    ],
    expectedDecision: 'insufficient_info',
    expectedEvidence: ['D1', 'D2'],
  },
  {
    id: 'BM-07',
    name: 'Equal-Authority Unresolved Conflict',
    category: 'conflict',
    description: 'Two undated final policies state contradictory CGPA thresholds (7.0 vs 8.0) and student sits between them (7.5).',
    question: 'Is Dev Malhotra (STU-160) eligible for Apex Grid as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Apex Grid. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Final Placement Policy. Drive: Apex Grid. Minimum CGPA: 8.0.' },
      { id: 'D3', content: 'Student Record. Student Name: Dev Malhotra. Student ID: STU-160. Current CGPA: 7.5.' },
    ],
    expectedDecision: 'insufficient_info',
    expectedEvidence: ['D1', 'D2', 'D3'],
  },
  {
    id: 'BM-08',
    name: 'Conflict Resolved by Student Exceeding Both',
    category: 'conflict',
    description: 'Two final policies conflict (7.0 vs 8.0), but student has 8.6 CGPA satisfying both bounds.',
    question: 'Is Sanya Gill (STU-161) eligible for Apex Grid as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Apex Grid. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Final Placement Policy. Drive: Apex Grid. Minimum CGPA: 8.0.' },
      { id: 'D3', content: 'Student Record. Student Name: Sanya Gill. Student ID: STU-161. Current CGPA: 8.6.' },
    ],
    expectedDecision: 'eligible',
    maxEvidence: 3,
  },
  {
    id: 'BM-09',
    name: 'Expired Policy Must Not Apply',
    category: 'temporal',
    description: 'Only available policy expired in 2025; engine must return insufficient_info.',
    question: 'Is Tara Joshi (STU-170) eligible for LegacySoft as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: LegacySoft. Effective from: 2025-01-01. Expires: 2025-12-31. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Student Record. Student Name: Tara Joshi. Student ID: STU-170. Current CGPA: 8.4.' },
    ],
    expectedDecision: 'insufficient_info',
    maxEvidence: 2,
  },
  {
    id: 'BM-10',
    name: 'Future-Effective Policy Ignored',
    category: 'temporal',
    description: 'Future policy raises cutoff to 9.0 starting 2026-09-01, while active policy requires 7.0.',
    question: 'Is Ishaan Roy (STU-171) eligible for StrataCloud as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: StrataCloud. Effective from: 2026-01-10. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Final Placement Policy. Drive: StrataCloud. Effective from: 2026-09-01. Minimum CGPA: 9.0.' },
      { id: 'D3', content: 'Student Record. Student Name: Ishaan Roy. Student ID: STU-171. Current CGPA: 7.6.' },
    ],
    expectedDecision: 'eligible',
    expectedEvidence: ['D1', 'D3'],
  },
  {
    id: 'BM-11',
    name: 'Approved Dean Waiver Overrides Clause',
    category: 'waiver',
    description: 'Student falls below CGPA threshold, but an approved waiver specifically covers the student.',
    question: 'Is Maya Kulkarni (STU-180) eligible for Meridian AI as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Meridian AI. Minimum CGPA: 8.0. No active backlogs allowed.' },
      { id: 'D2', content: 'Student Record. Student Name: Maya Kulkarni. Student ID: STU-180. Current CGPA: 7.4. Active backlogs: 0.' },
      { id: 'D3', content: 'Approved Waiver Record. Dean approved exception for Maya Kulkarni (STU-180). Drive: Meridian AI. Waiver relaxing minimum CGPA to 7.0.' },
    ],
    expectedDecision: 'eligible',
    expectedEvidence: ['D1', 'D2', 'D3'],
  },
  {
    id: 'BM-12',
    name: 'Student Identity Isolation',
    category: 'identity',
    description: 'Another student meets eligibility and holds a waiver; target student does not.',
    question: 'Is Karan Bose (STU-191) eligible for Kestrel Tech as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Kestrel Tech. Minimum CGPA: 8.0.' },
      { id: 'D2', content: 'Student Record. Student Name: Riya Sen. Student ID: STU-190. Current CGPA: 9.1.' },
      { id: 'D3', content: 'Approved Waiver Record. Dean approved waiver for Riya Sen (STU-190). Drive: Kestrel Tech. Waived CGPA requirement.' },
      { id: 'D4', content: 'Student Record. Student Name: Karan Bose. Student ID: STU-191. Current CGPA: 7.2.' },
    ],
    expectedDecision: 'ineligible',
    expectedEvidence: ['D1', 'D4'],
  },
  {
    id: 'BM-13',
    name: 'Ambiguous Multi-Student Query',
    category: 'ambiguity',
    description: 'Question asks about two students simultaneously; engine must return insufficient_info.',
    question: 'Are Aarav and Diya eligible for Vertex Cloud as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Vertex Cloud. Minimum CGPA: 7.5.' },
      { id: 'D2', content: 'Student Record. Student Name: Aarav. Student ID: STU-104. Current CGPA: 8.0.' },
      { id: 'D3', content: 'Student Record. Student Name: Diya. Student ID: STU-208. Current CGPA: 7.1.' },
    ],
    expectedDecision: 'insufficient_info',
    maxEvidence: 2,
  },
  {
    id: 'BM-14',
    name: 'Ambiguous Multi-Drive Query',
    category: 'ambiguity',
    description: 'Question asks about both Acme Corp and Vertex Labs drives simultaneously.',
    question: 'Is Aarav eligible for both Acme Corp and Vertex Labs drives as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: Acme Corp. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Final Placement Policy. Drive: Vertex Labs. Minimum CGPA: 8.5.' },
      { id: 'D3', content: 'Student Record. Student Name: Aarav. Student ID: STU-104. Current CGPA: 7.8.' },
    ],
    expectedDecision: 'insufficient_info',
    maxEvidence: 2,
  },
  {
    id: 'BM-15',
    name: 'Draft-Only Policy Yields Insufficient Info',
    category: 'precedence',
    description: 'No final policy exists; only a draft memo. Draft must not establish eligibility.',
    question: 'Is Siddharth Jain (STU-205) eligible for Flux Systems as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Draft Policy Proposal. Drive: Flux Systems. Status: Draft. Minimum CGPA: 7.0.' },
      { id: 'D2', content: 'Student Record. Student Name: Siddharth Jain. Student ID: STU-205. Current CGPA: 8.5.' },
    ],
    expectedDecision: 'insufficient_info',
    maxEvidence: 2,
  },
  {
    id: 'BM-16',
    name: 'Disciplinary Hold Disqualification',
    category: 'disqualification',
    description: 'Student excels academically but has an active disciplinary hold under zero-hold policy.',
    question: 'Is Nisha Patel (STU-220) eligible for QuantumCore as of 2026-04-15?',
    evaluationDate: '2026-04-15',
    documents: [
      { id: 'D1', content: 'Final Placement Policy. Drive: QuantumCore. Minimum CGPA: 7.0. No disciplinary hold permitted.' },
      { id: 'D2', content: 'Student Record. Student Name: Nisha Patel. Student ID: STU-220. Current CGPA: 9.4. Active disciplinary hold: yes.' },
    ],
    expectedDecision: 'ineligible',
    expectedEvidence: ['D1', 'D2'],
  },
];

function CANONICAL_30_DOCENARIO_QUESTION(): string {
  return CANONICAL_30_DOC_SCENARIO.question;
}
