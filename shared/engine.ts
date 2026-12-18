import type {
  ConflictRecord,
  ContextWarRequest,
  ContextWarResponse,
  CriterionEvaluation,
  CriterionKey,
  DecisionValue,
  DocumentAuthority,
  DocumentTemporalStatus,
  EvidenceContribution,
  ExtractedCriterion,
  ExtractedStudentFacts,
  GraphEdge,
  GraphNode,
  InsufficiencyReason,
  InvestigationResult,
  ParsedDocument,
  PlacementDocument,
  TimelineEntry,
} from './types.ts';
import { LIMITS, sanitizeEvidenceOutput } from './validation.ts';

export const DEFAULT_EVALUATION_DATE = '2026-04-15';

const CRITERION_LABELS: Record<CriterionKey, string> = {
  min_cgpa: 'Minimum CGPA',
  max_backlogs: 'Active Backlogs Limit',
  allowed_branches: 'Eligible Branches',
  min_attendance: 'Minimum Attendance',
  max_active_offers: 'Prior Active Offers Cap',
  allowed_grad_years: 'Graduation Cohort',
  no_disciplinary_hold: 'Disciplinary Standing',
  internship_required: 'Internship Prerequisite',
};

const KNOWN_BRANCHES = ['CSE', 'ECE', 'IT', 'EEE', 'ME', 'CE', 'AIML', 'DS', 'CSBS', 'IS', 'BIOTECH', 'CHEM'];

const BRANCH_ALIASES: Record<string, string> = {
  'computer science': 'CSE',
  'cs': 'CSE',
  'cse': 'CSE',
  'electronics': 'ECE',
  'ece': 'ECE',
  'information technology': 'IT',
  'it': 'IT',
  'electrical': 'EEE',
  'eee': 'EEE',
  'mechanical': 'ME',
  'me': 'ME',
  'civil': 'CE',
  'ce': 'CE',
  'ai/ml': 'AIML',
  'aiml': 'AIML',
  'data science': 'DS',
  'ds': 'DS',
  'csbs': 'CSBS',
  'information science': 'IS',
  'is': 'IS',
  'biotech': 'BIOTECH',
  'chemical': 'CHEM',
};

const AUTHORITY_RANK: Record<DocumentAuthority, number> = {
  official_correction: 50,
  approved_waiver: 45,
  final_policy: 40,
  tentative_notice: 20,
  draft_policy: 10,
  rejected_spoof: 0,
  student_record: 5,
  noise: 0,
};

function generateId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `inv-${Date.now().toString(36)}-${rand}`;
}

function parseWordOrDigit(raw: string): number | undefined {
  const cleaned = raw.trim().toLowerCase();
  if (/^\d+$/.test(cleaned)) return parseInt(cleaned, 10);
  const words: Record<string, number> = {
    zero: 0, none: 0, nil: 0, no: 0,
    one: 1, single: 1, a: 1, an: 1,
    two: 2, three: 3, four: 4, five: 5,
  };
  return words[cleaned];
}

function normalizeDate(raw: string): string | undefined {
  const trimmed = raw.trim().replace(/(\d)(?:st|nd|rd|th)\b/i, '$1');
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return trimmed;
  const slash = trimmed.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (slash) return `${slash[1]}-${slash[2]}-${slash[3]}`;

  const months: Record<string, string> = {
    jan: '01', january: '01',
    feb: '02', february: '02',
    mar: '03', march: '03',
    apr: '04', april: '04',
    may: '05',
    jun: '06', june: '06',
    jul: '07', july: '07',
    aug: '08', august: '08',
    sep: '09', sept: '09', september: '09',
    oct: '10', october: '10',
    nov: '11', november: '11',
    dec: '12', december: '12',
  };

  const dmy = trimmed.match(/^(\d{1,2})[\s\-]+([A-Za-z]+)[\s\-]+(\d{4})$/);
  if (dmy) {
    const mm = months[dmy[2].toLowerCase()];
    if (mm) return `${dmy[3]}-${mm}-${dmy[1].padStart(2, '0')}`;
  }
  const mdy = trimmed.match(/^([A-Za-z]+)[\s\-]+(\d{1,2}),?\s+(\d{4})$/);
  if (mdy) {
    const mm = months[mdy[1].toLowerCase()];
    if (mm) return `${mdy[3]}-${mm}-${mdy[2].padStart(2, '0')}`;
  }
  return undefined;
}

function extractLabeledDate(text: string, patterns: RegExp[]): string | undefined {
  for (const re of patterns) {
    const match = text.match(re);
    if (match && match[1]) {
      const parsed = normalizeDate(match[1]);
      if (parsed) return parsed;
    }
  }
  return undefined;
}

function inferImplicitPolicyDates(
  text: string,
  evaluationDate: string
): { implicitEffective?: string; implicitExpiry?: string; implicitExpired: boolean; implicitFuture: boolean } {
  const evalYear = parseInt(evaluationDate.slice(0, 4), 10);
  const lower = text.toLowerCase();
  let implicitEffective: string | undefined;
  let implicitExpiry: string | undefined;
  let implicitExpired = false;
  let implicitFuture = false;

  // Academic cycle spans like "2024-25 cycle", "2024–2025 placement season", "AY 2024-25"
  const cycleMatch = text.match(/\b(?:ay\s+|academic\s+year\s+|for\s+(?:the\s+)?|valid\s+for\s+(?:the\s+)?)?(20\d{2})\s*[-–/]\s*(\d{2}|20\d{2})\s*(?:placement\s+|recruitment\s+|hiring\s+|academic\s+)?(?:cycle|season|year|session)?\b/i);
  if (cycleMatch) {
    const startYear = parseInt(cycleMatch[1], 10);
    const endRaw = cycleMatch[2];
    const endYear = endRaw.length === 2 ? Math.floor(startYear / 100) * 100 + parseInt(endRaw, 10) : parseInt(endRaw, 10);
    if (endYear === startYear + 1 && startYear >= 2020 && endYear <= 2035) {
      const cycleEnd = `${endYear}-06-30`;
      const cycleStart = `${startYear}-07-01`;
      if (cycleEnd < evaluationDate) {
        implicitExpiry = cycleEnd;
        implicitExpired = true;
      } else if (cycleStart > evaluationDate) {
        implicitEffective = cycleStart;
        implicitFuture = true;
      }
    }
  }

  // Seasonal future phrasing: "starting Fall 2026", "effective from September 2026", "takes effect Spring 2027"
  const monthYearMatch = text.match(/\b(?:effective|starting|starts|from|beginning|takes?\s+effect(?:\s+in|\s+on)?|applies\s+from)\s+(?:the\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)\s+(20\d{2})\b/i);
  if (monthYearMatch) {
    const token = monthYearMatch[1].toLowerCase();
    const yr = monthYearMatch[2];
    const map: Record<string, string> = {
      jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
      apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
      aug: '08', august: '08', sep: '09', sept: '09', september: '09', oct: '10', october: '10',
      nov: '11', november: '11', dec: '12', december: '12',
      spring: '01', summer: '05', fall: '09', autumn: '09', winter: '11',
    };
    const mm = map[token];
    if (mm) {
      const candidate = `${yr}-${mm}-01`;
      if (candidate > evaluationDate) {
        implicitEffective = candidate;
        implicitFuture = true;
      } else {
        implicitEffective = candidate;
      }
    }
  }

  // "last year's policy" / "previous placement season" / "prior cycle policy"
  if (/\b(?:last\s+year(?:'s)?\s+(?:policy|circular|rule)|previous\s+(?:placement|academic|hiring)\s+(?:cycle|year|season)|valid\s+only\s+for\s+20(?:1\d|2[0-4]))\b/i.test(lower)) {
    implicitExpired = true;
    implicitExpiry = implicitExpiry || `${evalYear - 1}-12-31`;
  }

  // "next academic year" / "upcoming fall cycle" / "from next year"
  if (/\b(?:next\s+academic\s+year|upcoming\s+(?:fall|2027|2028)\s+(?:cycle|season|batch)|takes?\s+effect\s+next\s+year|applicable\s+from\s+next\s+year)\b/i.test(lower)) {
    implicitFuture = true;
    implicitEffective = implicitEffective || `${evalYear + 1}-01-01`;
  }

  return { implicitEffective, implicitExpiry, implicitExpired, implicitFuture };
}

function extractReferenceDate(question: string, docs: PlacementDocument[], explicit?: string): string {
  if (explicit && /^\d{4}-\d{2}-\d{2}$/.test(explicit)) return explicit;

  const qDate = extractLabeledDate(question, [
    /as of\s+(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]+\s+\d{4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/i,
    /on\s+(\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-z]+\s+\d{4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})/i,
    /evaluation date[:\s]+(\d{4}-\d{2}-\d{2})/i,
  ]);
  if (qDate) return qDate;

  for (const doc of docs) {
    const dDate = extractLabeledDate(doc.content, [
      /(?:evaluation date|current date|reference date|today(?:'s date)?)[:\s]+(\d{4}-\d{2}-\d{2})/i,
    ]);
    if (dDate) return dDate;
  }

  return DEFAULT_EVALUATION_DATE;
}

function normalizeBranchToken(token: string): string | undefined {
  const cleaned = token.trim().toLowerCase().replace(/[^a-z/]/g, '');
  if (!cleaned) return undefined;
  if (BRANCH_ALIASES[cleaned]) return BRANCH_ALIASES[cleaned];
  const upper = cleaned.toUpperCase();
  if (KNOWN_BRANCHES.includes(upper)) return upper;
  return undefined;
}

function parseBranchList(raw: string): string[] {
  const tokens = raw.split(/[,/;&]|\band\b|\bor\b/i);
  const found = new Set<string>();
  for (const tok of tokens) {
    const norm = normalizeBranchToken(tok);
    if (norm) found.add(norm);
  }
  return Array.from(found).sort();
}

function extractDriveNameFromText(text: string): string | undefined {
  const patterns = [
    /(?:placement\s+drive|company\s+drive|drive\s*name|drive|company|employer|organization|recruiter)\s*[:=-]\s*([A-Z][A-Za-z0-9&.\- ]{1,36}?)(?=[.,;\n|)]|$)/i,
    /(?:[Pp]lacement\s+[Pp]olicy|[Pp]olicy|[Cc]ircular|[Nn]otice|[Cc]orrigendum|[Gg]uidelines|[Cc]riteria|[Hh]iring\s+[Rr]ules?)\s+(?:for|of)\s+(?:the\s+)?([A-Z][A-Za-z0-9&.\-]{1,28}(?:\s+[A-Z][A-Za-z0-9&.\-]{1,20})?)(?=[.,;\n|)]|\s+(?:[Pp]lacement|[Cc]ampus|[Dd]rive|[Rr]ole|[Hh]iring|[Rr]ecruitment|[Aa]s\s+of)\b|$)/,
    /for\s+(?:the\s+)?([A-Z][A-Za-z0-9&.\-]{1,28}(?:\s+[A-Z][A-Za-z0-9&.\-]{1,20})?)\s+(?:campus\s+)?(?:placement\s+)?(?:drive|role|internship|interview|hiring|recruitment)/i,
    /[Ee]ligible\s+for\s+(?:the\s+)?([A-Z][A-Za-z0-9&.\-]{2,28}(?:\s+(?:Corp|Labs|Systems|Tech|AI|Solutions|Technologies|Global|Cloud|Analytics|Capital|Dynamics|Networks|Software))?)(?=\s*\?|\s+drive|\s+as\s+of|\s+on\s+\d|$|,|\.)/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const cleaned = m[1].trim().replace(/\s+(?:drive|placement|campus|policy|notice|student|record|final|draft)$/i, '').trim();
      const lower = cleaned.toLowerCase();
      if (
        cleaned.length >= 2 &&
        !['all', 'any', 'the', 'this', 'both', 'either', 'general', 'campus', 'placement', 'university', 'student', 'students', 'academic', 'a', 'an'].includes(lower)
      ) {
        return cleaned;
      }
    }
  }
  return undefined;
}

function extractAllDriveMentionsInQuestion(question: string): string[] {
  const found = new Set<string>();
  const bothMatch = question.match(/for\s+(?:both|either)\s+([A-Z][A-Za-z0-9&.\- ]+?)\s+(?:and|or)\s+([A-Z][A-Za-z0-9&.\- ]+?)(?:\s+drives?|\s+placements?|\?|$)/);
  if (bothMatch) {
    found.add(bothMatch[1].trim());
    found.add(bothMatch[2].trim());
  }
  const drivePairs = question.match(/([A-Z][A-Za-z0-9&\-]+)\s+and\s+([A-Z][A-Za-z0-9&\-]+)\s+(?:placement\s+)?drives/i);
  if (drivePairs) {
    found.add(drivePairs[1].trim());
    found.add(drivePairs[2].trim());
  }
  const slashDrives = question.match(/([A-Z][A-Za-z0-9]+)\s*\/\s*([A-Z][A-Za-z0-9]+)\s+drive/i);
  if (slashDrives) {
    found.add(slashDrives[1].trim());
    found.add(slashDrives[2].trim());
  }
  return Array.from(found);
}

function extractStudentIds(text: string): string[] {
  const ids = new Set<string>();
  const matches = text.matchAll(/\b((?:STU|STD|SID|ROLL)[-_]?\d{2,6}|S\d{3,5}|20\d{2}[A-Z]{2,4}\d{2,4})\b/gi);
  for (const m of matches) {
    ids.add(m[1].toUpperCase());
  }
  return Array.from(ids);
}

function extractStudentNames(text: string): string[] {
  const names = new Set<string>();
  const labeled = text.matchAll(/(?:student\s+name|candidate\s+name|for\s+student|granted\s+to|approved\s+for|exception\s+for|waiver\s+for|student|candidate|applicant|name)\s*[:=-]?\s*([A-Za-z]+(?:\s+[A-Za-z]+)?)(?=[.,;\n|()\]]|\s+(?:is|has|holds|with|from|STU|SID|ROLL|S\d|who|to|for|as|on|in)\b|$)/gi);
  const stopWords = new Set([
    'Policy', 'Draft', 'Final', 'Official', 'Placement', 'Drive', 'Campus', 'University',
    'Student', 'Students', 'All', 'Any', 'Notice', 'Correction', 'Waiver', 'Exception',
    'Approval', 'Approved', 'Minimum', 'Maximum', 'Active', 'Branch', 'Branches',
    'Eligible', 'Ineligible', 'Record', 'Academic', 'Department', 'Committee', 'Dean',
    'Cell', 'Office', 'Report', 'System', 'Company', 'Labs', 'Corp', 'None', 'Yes', 'No',
    'Effective', 'Expires', 'Issued', 'Dated', 'Status', 'Subject', 'Title', 'Note',
    'Pending', 'Rejected', 'Denied', 'Revoked', 'Unverified', 'General', 'Section',
    'Circular', 'Update', 'Memo', 'Bulletin', 'Registry', 'Transcript', 'Profile',
    'The', 'This', 'That', 'These', 'Those', 'Both', 'Either', 'Please', 'Can', 'Are',
    'Name', 'Id', 'ID', 'Profile', 'Sheet', 'Info', 'Data', 'Who', 'Is', 'In', 'For',
    'Has', 'With', 'May', 'Must', 'Shall', 'Should', 'Will', 'Would', 'Could', 'Not',
  ]);
  for (const m of labeled) {
    const candidate = m[1].trim();
    const parts = candidate.split(/\s+/);
    // Strictly require each word to be capitalized like a proper name (prevents matching lowercase prose)
    const properlyCapitalized = parts.every((p) => /^[A-Z][a-z]+$/.test(p));
    if (!properlyCapitalized) continue;
    if (parts.length > 0 && !stopWords.has(parts[0]) && (parts.length === 1 || !stopWords.has(parts[1]))) {
      names.add(candidate);
    }
  }
  return Array.from(names);
}

function extractQuestionTarget(question: string): {
  studentId?: string;
  studentName?: string;
  drive?: string;
  multiStudentAmbiguous: boolean;
  multiDriveAmbiguous: boolean;
} {
  const studentIds = extractStudentIds(question);
  const multiDriveMentions = extractAllDriveMentionsInQuestion(question);
  const multiDriveAmbiguous =
    multiDriveMentions.length >= 2 ||
    /\b(?:both|either|multiple)\s+(?:campus\s+)?(?:placement\s+)?drives\b/i.test(question) ||
    /\ball\s+drives\b/i.test(question);

  // Check multi-student patterns
  const multiIdAmbiguous = studentIds.length >= 2;
  const bothStudentsMatch = question.match(/\b(?:are|can|will|should)\s+(?:both|either)\s+([A-Z][a-z]+)\s+(?:and|or)\s+([A-Z][a-z]+)/i);
  const pairNamesMatch = question.match(/\b(?:is|are|can)\s+([A-Z][a-z]+)\s+(?:and|or)\s+([A-Z][a-z]+)\s+(?:eligible|qualified|allowed|permitted)/i);
  const pluralStudents = /\b(?:are\s+all\s+students|all\s+students|every\s+student|both\s+students|both\s+candidates|which\s+students)\b/i.test(question);
  const multiStudentAmbiguous = multiIdAmbiguous || Boolean(bothStudentsMatch) || Boolean(pairNamesMatch) || pluralStudents;

  let studentName: string | undefined;
  if (!multiStudentAmbiguous) {
    const qPatterns = [
      /\b(?:[Ii]s|[Cc]an|[Ww]ill|[Dd]oes)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?:\s*\([^)]+\))?\s+(?:eligible|qualified|allowed|permitted|meet|satisfy|apply)/,
      /\b[Ee]ligibility\s+(?:of|for)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?:\s*\([^)]+\))?(?=\s+for|\s+in|\?|$)/,
    ];
    for (const re of qPatterns) {
      const m = question.match(re);
      if (m && m[1]) {
        const candidate = m[1].trim();
        if (!['Student', 'Candidate', 'Applicant', 'This', 'That', 'The', 'He', 'She', 'They', 'Anyone', 'Everyone', 'Both', 'Either'].includes(candidate.split(/\s+/)[0])) {
          studentName = candidate;
          break;
        }
      }
    }
    if (!studentName) {
      const fallback = extractStudentNames(question);
      if (fallback.length === 1) studentName = fallback[0];
    }
  }

  const drive = multiDriveAmbiguous ? undefined : extractDriveNameFromText(question);

  return {
    studentId: multiIdAmbiguous ? undefined : studentIds[0],
    studentName,
    drive,
    multiStudentAmbiguous,
    multiDriveAmbiguous,
  };
}

function extractTitle(content: string, id: string): string {
  const firstLine = content.split('\n').map((l) => l.trim()).find((l) => l.length > 0);
  if (!firstLine) return `Document ${id}`;
  const cleaned = firstLine.replace(/^(?:title|subject|header)\s*:\s*/i, '').trim();
  return cleaned.length > 72 ? `${cleaned.slice(0, 69)}...` : cleaned;
}

function extractSupersedesIds(text: string, selfId: string): string[] {
  const ids = new Set<string>();
  const patterns = [
    /(?:supersedes|replaces|overrides|amends|revokes|cancels|updates|corrects|nullifies)\s+(?:document\s+|policy\s+|notice\s+|circular\s+|record\s+)?([A-Za-z0-9_-]{1,20}(?:\s*,\s*[A-Za-z0-9_-]{1,20})*)/gi,
  ];
  const ignore = new Set(['the', 'all', 'any', 'earlier', 'previous', 'prior', 'old', 'draft', 'policy', 'policies', 'notice', 'circular', 'rule', 'rules', 'record', 'records', 'requirement', 'clause', 'and', 'or']);
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const rawList = m[1].split(/[,;\s]+/);
      for (const token of rawList) {
        const clean = token.trim().replace(/[.)]$/, '');
        if (!clean || ignore.has(clean.toLowerCase())) continue;
        if (clean.toLowerCase() === selfId.toLowerCase()) continue;
        if (/^(?:D|DOC|POL|COR|REF|REC|W|N|C|P|A|B)[-_]?\d+$/i.test(clean) || /\d/.test(clean)) {
          ids.add(clean);
        }
      }
    }
  }
  return Array.from(ids);
}

function detectSpoofOrFake(text: string): { isSpoof: boolean; reason?: string } {
  const lower = text.toLowerCase();
  const spoofPatterns: Array<[RegExp, string]> = [
    [/\b(?:forged|fake|fabricated|counterfeit|spoofed|tampered)\b/, 'Marked as forged or fabricated'],
    [/\b(?:unofficial|unverified|unsigned|not\s+signed|unauthenticated)\b/, 'Unofficial or unsigned source'],
    [/\b(?:whatsapp|telegram|reddit|discord|anonymous\s+tip|rumor|rumour|gossip|forum\s+post|blog\s+post|chat\s+message|peer\s+chat|forwarded\s+message|hearsay)\b/, 'Informal unverified communication channel'],
    [/\b(?:self[- ]?approved|self[- ]?declared\s+waiver|student\s+claims?\s+policy|claimed\s+verbal|verbal\s+promise\s+without\s+record)\b/, 'Unverified self-claimed exception or correction'],
    [/\b(?:pending\s+approval|pending\s+signature|awaiting\s+approval|awaiting\s+dean|not\s+yet\s+approved|unapproved|never\s+approved)\b/, 'Pending or unapproved document'],
    [/\b(?:waiver\s+denied|exception\s+denied|waiver\s+rejected|exception\s+rejected|request\s+rejected|request\s+denied|revoked\s+waiver|waiver\s+revoked|withdrawn\s+exception)\b/, 'Denied, rejected, or revoked waiver'],
  ];
  for (const [re, reason] of spoofPatterns) {
    if (re.test(lower)) {
      return { isSpoof: true, reason };
    }
  }
  return { isSpoof: false };
}

function extractCriteriaFromDocument(
  docId: string,
  text: string,
  authority: DocumentAuthority,
  authorityRank: number,
  meta: {
    issuedDate?: string;
    effectiveDate?: string;
    expiryDate?: string;
    driveScope?: string;
    supersedesIds: string[];
  }
): ExtractedCriterion[] {
  const criteria: ExtractedCriterion[] = [];
  const base = {
    sourceDocId: docId,
    authority,
    authorityRank,
    ...meta,
  };

  // 1. Minimum CGPA / GPA paraphrases
  const cgpaPatterns = [
    /(?:minimum|min\.?|at\s+least|no\s+less\s+than|required|qualifying|cutoff|threshold)\s+(?:cgpa|gpa|grade\s+point\s+average)(?:\s+(?:is\s+)?(?:revised|updated|changed|lowered|raised|amended|set|adjusted|relaxed|now)(?:\s+to|\s+at)?|\s+of|\s+is|\s*[:=<>]+)?\s*(\d(?:\.\d{1,2})?)/i,
    /(?:cgpa|gpa|grade\s+point\s+average)\s*(?:>=|≥|of\s+at\s+least|no\s+less\s+than|must\s+be\s+(?:at\s+least|>=|≥|above)|required\s*[:=]|bar\s*(?:is|of|:|=)?|of)\s*(\d(?:\.\d{1,2})?)/i,
    /(?:cgpa|gpa)\s+(?:cutoff|requirement|threshold|criterion|score)\s*(?:is|was|has\s+been|raised\s+to|lowered\s+to|updated\s+to|changed\s+to|revised\s+to|set\s+(?:to|at)|amended\s+to|relaxed\s+to|dropped\s+to|bumped\s+to|now)?\s*[:=]?\s*(\d(?:\.\d{1,2})?)/i,
    /(?:below|under|less\s+than|lower\s+than)\s+(?:a\s+)?(\d(?:\.\d{1,2})?)\s+(?:cgpa|gpa)/i,
    /(?:cgpa|gpa)\s+(?:below|under|less\s+than|lower\s+than)\s+(\d(?:\.\d{1,2})?)\s+(?:are|is|results\s+in|will\s+be|deemed)\s+(?:ineligible|disqualified|not\s+eligible|rejected)/i,
    /(?:requires?|need(?:s)?|must\s+(?:hold|have|maintain))\s+(?:a\s+|an\s+)?(?:cgpa|gpa|grade\s+point\s+average)\s+(?:of\s+)?(?:at\s+least\s+)?(\d(?:\.\d{1,2})?)/i,
    /(\d(?:\.\d{1,2})?)\s*(?:\+)?\s*(?:cgpa|gpa)\s+(?:or\s+higher|or\s+above|or\s+better|minimum|required)/i,
    /score\s+(?:at\s+least\s+)?(\d\.\d{1,2})\s+(?:or\s+(?:higher|above|better))/i,
  ];
  for (const re of cgpaPatterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = parseFloat(m[1]);
      if (val >= 0 && val <= 10) {
        criteria.push({ criterion: 'min_cgpa', value: val, rawText: m[0], ...base });
        break;
      }
    }
  }

  // 2. Max active backlogs / arrears paraphrases
  if (/(?:no|zero|0|free\s+(?:of|from))\s+(?:any\s+)?(?:active|live|current|standing|pending|uncleared)?\s*(?:backlogs?|arrears?|failed\s+courses?)/i.test(text) ||
      /(?:active|live|current|standing)\s*(?:backlogs?|arrears?)\s*(?:must\s+be\s+|[:=]\s*|allowed\s*[:=]\s*|are\s+)?(?:0|zero|none|nil|not\s+allowed|prohibited)/i.test(text) ||
      /(?:students?\s+with\s+)?(?:any|1\s+or\s+more|one\s+or\s+more|active)\s+(?:active\s+)?(?:backlogs?|arrears?)\s+(?:are|is|will\s+be)\s+(?:ineligible|disqualified|not\s+eligible|barred)/i.test(text) ||
      /no\s+(?:backlogs?|arrears?)\s+(?:are\s+)?(?:allowed|permitted|accepted)/i.test(text) ||
      /clear\s+academic\s+record\s+with\s+no\s+(?:standing\s+)?(?:backlogs?|arrears?)/i.test(text)) {
    criteria.push({ criterion: 'max_backlogs', value: 0, rawText: 'No active backlogs/arrears allowed', ...base });
  } else {
    const blPatterns = [
      /(?:maximum|max\.?|up\s+to|at\s+most|no\s+more\s+than|tolerate\s+up\s+to|allows?\s+up\s+to)\s+(\d+|zero|one|two|three|four|five)\s+(?:active|live|current|standing|pending)?\s*(?:backlogs?|arrears?)/i,
      /(?:active|live|current|standing)?\s*(?:backlogs?|arrears?)\s*(?:<=|≤|capped\s+at|limit\s*(?:is|[:=])|allowed\s*(?:is|[:=])|relaxed\s+to|revised\s+to|updated\s+to)\s*(\d+|zero|one|two|three|four|five)/i,
    ];
    for (const re of blPatterns) {
      const m = text.match(re);
      if (m && m[1]) {
        const val = parseWordOrDigit(m[1]);
        if (val !== undefined) {
          criteria.push({ criterion: 'max_backlogs', value: val, rawText: m[0], ...base });
          break;
        }
      }
    }
  }

  // 3. Allowed branches paraphrases
  const branchPatterns = [
    /(?:eligible|allowed|permitted|open\s+to|restricted\s+to|exclusively\s+for|only\s+for|accepts?\s+(?:students?|candidates?)\s+from)\s+(?:branches?|departments?|programs?|disciplines?|majors?)?\s*[:=-]?\s*([A-Za-z/,\s&]+?)(?=[.;\n]|students?|candidates?|only\b|graduates?|majors?\b|\s+are\b|\s+may\b|\s+can\b|$)/i,
    /(?:branches?|departments?|disciplines?)\s+(?:eligible|allowed|permitted|revised\s+to|updated\s+to|expanded\s+to|restricted\s+to)\s*[:=-]?\s*([A-Za-z/,\s&]+?)(?=[.;\n]|students?|\s+are\b|$)/i,
    /open\s+(?:only\s+)?to\s+([A-Z]{2,6}(?:\s*(?:,|\/|&|\band\b|\bor\b)\s*[A-Z]{2,6})*)\s*(?:students?|candidates?|branches?|graduates?|majors?)?(?=[.;\n]|$)/,
  ];
  for (const re of branchPatterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const list = parseBranchList(m[1]);
      if (list.length > 0) {
        criteria.push({ criterion: 'allowed_branches', value: list, rawText: m[0], ...base });
        break;
      }
    }
  }

  // 4. Minimum attendance paraphrases
  const attPatterns = [
    /(?:minimum|min\.?|at\s+least|no\s+less\s+than|required)\s+(?:class\s+)?attendance(?:\s+of|\s+is|\s*[:=])?\s*(\d{2,3})\s*(?:%|percent)/i,
    /(?:minimum|at\s+least)\s+(\d{2,3})\s*(?:%|percent)\s+(?:class\s+)?attendance/i,
    /attendance\s*(?:>=|≥|threshold\s+(?:of|is)|must\s+be\s+(?:at\s+least|>=|≥)|requirement\s*(?:is|[:=]|updated\s+to|revised\s+to|now))\s*(\d{2,3})\s*(?:%|percent)/i,
  ];
  for (const re of attPatterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = parseInt(m[1], 10);
      if (val >= 0 && val <= 100) {
        criteria.push({ criterion: 'min_attendance', value: val, rawText: m[0], ...base });
        break;
      }
    }
  }

  // 5. Max active offers paraphrases
  if (/(?:no\s+(?:prior|existing|active|previous)\s+(?:job\s+|placement\s+)?offers?|zero\s+(?:active\s+|job\s+)?offers?|single\s+offer\s+policy|unplaced\s+(?:students?|candidates?)\s+only|already\s+placed\s+students?\s+(?:are|is|cannot)\s+(?:ineligible|not\s+eligible|apply)|students?\s+with\s+prior\s+placements?\s+(?:cannot|may\s+not)\s+apply|one\s+student\s+one\s+job)/i.test(text)) {
    criteria.push({ criterion: 'max_active_offers', value: 0, rawText: 'No prior active offers allowed', ...base });
  } else {
    const offerPatterns = [
      /(?:maximum|max\.?|at\s+most|up\s+to|no\s+more\s+than)\s+(\d+|zero|one|two|three)\s+(?:prior|existing|active|job)?\s*offers?/i,
      /(?:prior|existing|active)\s+offers?\s*(?:<=|≤|limit\s*[:=]|allowed\s*[:=])\s*(\d+|zero|one|two|three)/i,
    ];
    for (const re of offerPatterns) {
      const m = text.match(re);
      if (m && m[1]) {
        const val = parseWordOrDigit(m[1]);
        if (val !== undefined) {
          criteria.push({ criterion: 'max_active_offers', value: val, rawText: m[0], ...base });
          break;
        }
      }
    }
  }

  // 6. Graduation cohort paraphrases
  const gradPatterns = [
    /(?:eligible\s+(?:batch|cohort|graduation\s+years?)|open\s+to\s+(?:batch|class\s+of)|graduating\s+in|class\s+of|batch\s+of|cohort)\s*[:=-]?\s*(20\d{2}(?:\s*(?:,|\/|&|\band\b|\bor\b)\s*20\d{2})*)/i,
  ];
  for (const re of gradPatterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const years = Array.from(new Set(m[1].match(/20\d{2}/g) || [])).sort();
      if (years.length > 0) {
        criteria.push({ criterion: 'allowed_grad_years', value: years, rawText: m[0], ...base });
        break;
      }
    }
  }

  // 7. Disciplinary hold paraphrases
  if (/(?:no\s+(?:pending\s+|active\s+)?disciplinary\s+(?:hold|action|cases?|record|incidents?|suspension)|free\s+(?:from|of)\s+(?:academic\s+probation|disciplinary\s+(?:hold|action))|clean\s+(?:disciplinary|conduct)\s+(?:record|standing)|disciplinary\s+hold\s+(?:disqualifies|renders\s+ineligible|not\s+permitted)|no\s+academic\s+probation|students?\s+(?:on|with)\s+(?:disciplinary\s+(?:hold|suspension)|academic\s+probation|conduct\s+hold)\s+(?:are|is)\s+(?:ineligible|disqualified))/i.test(text)) {
    criteria.push({ criterion: 'no_disciplinary_hold', value: true, rawText: 'No active disciplinary hold permitted', ...base });
  }

  // 8. Internship required paraphrases
  if (/(?:completed\s+(?:industry\s+|summer\s+)?internship\s+(?:is\s+)?required|mandatory\s+(?:summer\s+|industry\s+)?internship|internship\s+prerequisite\s*[:=]\s*(?:yes|required|true)|must\s+have\s+completed\s+(?:a\s+|an\s+)?(?:summer\s+|industry\s+)?internship|prior\s+internship\s+experience\s+(?:is\s+)?mandatory)/i.test(text)) {
    criteria.push({ criterion: 'internship_required', value: true, rawText: 'Completed internship required', ...base });
  }

  return criteria;
}

function extractStudentFactsFromDocument(docId: string, text: string): Partial<ExtractedStudentFacts> {
  const facts: Partial<ExtractedStudentFacts> = {};

  // CGPA / GPA paraphrases
  const cgpaMatch =
    text.match(/(?:current\s+)?(?:cgpa|gpa|grade\s+point\s+average)\s*(?:stands\s+at|is|of|:|=|\s)\s*(\d(?:\.\d{1,2})?)/i) ||
    text.match(/\b(?:holds?|maintains?|earned|scored|has)\s+(?:a\s+|an\s+)?(\d\.\d{1,2})\s*(?:cgpa|gpa)\b/i) ||
    text.match(/\b(\d\.\d{1,2})\s+(?:cumulative\s+)?(?:cgpa|gpa)\b/i);
  if (cgpaMatch && cgpaMatch[1]) {
    const val = parseFloat(cgpaMatch[1]);
    if (val >= 0 && val <= 10) facts.cgpa = val;
  }

  // Active backlogs / arrears paraphrases
  if (/(?:active|live|current|standing)?\s*(?:backlogs?|arrears?)\s*(?:is|are|:|=)\s*(?:0|zero|none|nil)/i.test(text) ||
      /\b(?:no|zero|0|nil)\s+(?:active|live|current|standing|pending)?\s*(?:backlogs?|arrears?)\b/i.test(text) ||
      /\bcleared\s+all\s+(?:subjects?|courses?|exams?)\b/i.test(text) ||
      /\bfree\s+of\s+(?:active\s+)?(?:backlogs?|arrears?)\b/i.test(text)) {
    facts.activeBacklogs = 0;
  } else {
    const blMatch =
      text.match(/(?:active|live|current|standing)?\s*(?:backlogs?|arrears?)\s*(?:is|are|:|=)\s*(\d+|zero|one|two|three|four|five)/i) ||
      text.match(/\b(?:has|carries|with)\s+(\d+|one|two|three|four|five)\s+(?:active|live|current|standing)?\s*(?:backlogs?|arrears?)\b/i) ||
      text.match(/\b(\d+|one|two|three)\s+(?:active|live|current|standing)\s+(?:backlogs?|arrears?)\b/i);
    if (blMatch && blMatch[1]) {
      const val = parseWordOrDigit(blMatch[1]);
      if (val !== undefined) facts.activeBacklogs = val;
    }
  }

  // Branch paraphrases
  const brMatch =
    text.match(/(?:branch|department|major|program|discipline)\s*(?:is|:|=)\s*([A-Za-z/ ]{2,28})(?=[.,;\n|)]|$)/i) ||
    text.match(/\b(?:B\.?Tech|B\.?E\.?|M\.?Tech|undergraduate)\s+(?:student\s+)?(?:in\s+)?([A-Za-z/ ]{2,24}?)(?=[.,;\n|)]|\s+graduating|\s+with|\s+class|\s+cohort|$)/i);
  if (brMatch && brMatch[1]) {
    const norm = normalizeBranchToken(brMatch[1]);
    if (norm) facts.branch = norm;
  }

  // Attendance paraphrases
  const attMatch =
    text.match(/attendance\s*(?:is|stands\s+at|of|:|=)\s*(\d{1,3})\s*(?:%|percent)/i) ||
    text.match(/\battended\s+(\d{1,3})\s*(?:%|percent)\s+of\s+classes/i) ||
    text.match(/\b(\d{1,3})\s*(?:%|percent)\s+(?:class\s+)?attendance\b/i);
  if (attMatch && attMatch[1]) {
    const val = parseInt(attMatch[1], 10);
    if (val >= 0 && val <= 100) facts.attendance = val;
  }

  // Active offers paraphrases (check negation FIRST)
  if (/(?:active|existing|prior|job|placement)?\s*offers?\s*(?:is|are|:|=)\s*(?:0|zero|none|nil)/i.test(text) ||
      /\b(?:no|zero|0|nil)\s+(?:(?:active|existing|prior|full[- ]time|job|placement)\s+)+offers?\b/i.test(text) ||
      /\b(?:does\s+not|doesn't|do\s+not|don't|has\s+not|hasn't|have\s+not|haven't|never)\s+(?:hold|have|possess|accepted|received)\s+(?:any\s+|a\s+|an\s+)?(?:(?:active|existing|prior|full[- ]time|job|placement)\s+)*offers?\b/i.test(text) ||
      /\bnot\s+(?:yet\s+)?placed\b/i.test(text) ||
      /\bunplaced\b/i.test(text)) {
    facts.activeOffers = 0;
  } else {
    const offMatch =
      text.match(/(?:active|existing|prior|placement|job)\s+offers?\s*(?:is|are|:|=)\s*(\d+|one|two|three)/i) ||
      text.match(/\bholds?\s+(\d+|one|two|three|a|an)\s+(?:active|existing|prior|full[- ]time|job)?\s*(?:placement\s+)?offers?\b/i);
    if (offMatch && offMatch[1]) {
      const val = parseWordOrDigit(offMatch[1]);
      if (val !== undefined) facts.activeOffers = val;
    } else if (/\balready\s+placed\b/i.test(text) || /\baccepted\s+(?:an|a)\s+(?:full[- ]time\s+)?offer\b/i.test(text)) {
      facts.activeOffers = 1;
    }
  }

  // Graduation year paraphrases
  const gyMatch =
    text.match(/(?:graduation\s+year|grad\s+year|batch|cohort|class\s+of)\s*(?:is|:|=)?\s*(20\d{2})/i) ||
    text.match(/\bgraduating\s+(?:in\s+)?(20\d{2})\b/i);
  if (gyMatch && gyMatch[1]) {
    facts.gradYear = parseInt(gyMatch[1], 10);
  }

  // Disciplinary hold paraphrases (check negation FIRST so "does not have an active hold" never triggers positive!)
  if (/(?:disciplinary\s+(?:hold|action|record|status)\s*(?:is|:|=)\s*(?:none|clear|clean|no|false|inactive)|no\s+(?:active\s+|pending\s+)?disciplinary\s+(?:hold|action|record|cases?)|(?:does\s+not|doesn't|do\s+not|has\s+no|have\s+no|without\s+(?:any\s+)?)\s*(?:have\s+)?(?:an?\s+|any\s+)?(?:active\s+|pending\s+)?(?:disciplinary|conduct)\s+(?:hold|action|record|case|suspension)|clean\s+(?:disciplinary|conduct)\s+(?:record|standing)|good\s+(?:academic\s+)?standing|free\s+(?:from|of)\s+(?:disciplinary|probation))/i.test(text)) {
    facts.disciplinaryHold = false;
  } else if (/(?:disciplinary\s+(?:hold|action|suspension)\s*(?:is|:|=)\s*(?:active|yes|true|pending)|has\s+(?:an\s+)?active\s+(?:disciplinary|conduct)\s+hold|on\s+academic\s+probation|currently\s+suspended|under\s+disciplinary\s+action|disciplinary\s+hold\s+placed|placed\s+on\s+disciplinary\s+suspension)/i.test(text)) {
    facts.disciplinaryHold = true;
  }

  // Internship paraphrases (check negation FIRST so "has not completed a summer internship" never triggers positive!)
  if (/(?:internship\s+(?:completed|status|experience)\s*(?:is|:|=)\s*(?:no|false|none|incomplete)|(?:has\s+not|hasn't|have\s+not|haven't|did\s+not|didn't|not\s+yet)\s+completed\s+(?:a\s+|an\s+|any\s+)?(?:summer\s+|industry\s+|mandatory\s+)?internship|no\s+(?:summer\s+|industry\s+)?internship\s+(?:completed|experience))/i.test(text)) {
    facts.internshipCompleted = false;
  } else if (/(?:internship\s+(?:completed|status|experience)\s*(?:is|:|=)\s*(?:yes|true|completed|verified)|completed\s+(?:a\s+|an\s+|summer\s+|industry\s+)?internship)/i.test(text)) {
    facts.internshipCompleted = true;
  }

  return facts;
}

function classifyDocument(doc: PlacementDocument, evaluationDate: string): ParsedDocument {
  const text = doc.content;
  const lower = text.toLowerCase();
  const title = extractTitle(text, doc.id);

  const datePattern = '(\\d{4}[\\-/]\\d{2}[\\-/]\\d{2}|\\d{1,2}(?:st|nd|rd|th)?[\\s\\-]+[A-Za-z]+[\\s\\-]+\\d{4}|[A-Za-z]+[\\s\\-]+\\d{1,2}(?:st|nd|rd|th)?,?\\s+\\d{4})';
  const issuedDate = extractLabeledDate(text, [
    new RegExp(`(?:issued(?:\\s+on)?|dated|date|published(?:\\s+on)?|created(?:\\s+on)?)\\s*[:=-]\\s*${datePattern}`, 'i'),
  ]);
  const explicitEffective = extractLabeledDate(text, [
    new RegExp(`(?:effective(?:\\s+from|\\s+date|\\s+on)?|valid\\s+from|applies\\s+from|starts?(?:\\s+on)?|takes?\\s+effect(?:\\s+on)?)\\s*[:=-]?\\s*${datePattern}`, 'i'),
  ]);
  const explicitExpiry = extractLabeledDate(text, [
    new RegExp(`(?:expir(?:es|y|ed)(?:\\s+on|\\s+date)?|valid\\s+(?:until|through|till)|ends?(?:\\s+on)?|sunset\\s+date)\\s*[:=-]?\\s*${datePattern}`, 'i'),
  ]);

  const implicitDates = inferImplicitPolicyDates(text, evaluationDate);
  const effectiveDate = explicitEffective || implicitDates.implicitEffective;
  const expiryDate = explicitExpiry || implicitDates.implicitExpiry;

  const driveScope = extractDriveNameFromText(text);
  const studentIds = extractStudentIds(text);
  const studentNames = extractStudentNames(text);
  const supersedesIds = extractSupersedesIds(text, doc.id);

  const explicitExpired = /\b(?:status\s*:\s*expired|expired\s+policy|no\s+longer\s+valid|archived\s+policy|obsolete|sunsetted)\b/i.test(text);
  const explicitFuture = /\b(?:status\s*:\s*future|future[- ]effective|upcoming\s+policy\s+not\s+yet\s+active)\b/i.test(text);

  const isExpired =
    explicitExpired ||
    implicitDates.implicitExpired ||
    (expiryDate !== undefined && expiryDate < evaluationDate);
  const isFuture =
    explicitFuture ||
    implicitDates.implicitFuture ||
    (effectiveDate !== undefined && effectiveDate > evaluationDate);

  const spoofCheck = detectSpoofOrFake(text);
  const isExplicitDraft = /\b(?:draft(?:\s+policy|\s+proposal|\s+circular|\s+memo)?|status\s*:\s*draft|proposed\s+(?:policy|amendment|rule|change)|proposal\s+only|working\s+draft|rough\s+notes?|not\s+finalized|discussion\s+document|template\s+policy)\b/i.test(lower);
  const isOfficialCorrection = /\b(?:official\s+correction|corrigendum|official\s+amendment|official\s+addendum|formal\s+correction|corrected\s+policy|placement\s+cell\s+correction|dean(?:'s)?\s+amendment|signed\s+corrigendum|amended\s+(?:threshold|criteria|policy)|revised\s+official\s+circular|errata)\b/i.test(lower);
  const isWaiverMention = /\b(?:waiver|exception|exemption|special\s+permission|relaxation\s+granted|waived)\b/i.test(lower);
  const isPolicyStatement = /\b(?:policy|circular|rule|criteria|criterion|cutoff|requirement|eligible\s+branches|open\s+to|exclusively\s+for|minimum\s+(?:cgpa|gpa|attendance)|no\s+active\s+(?:backlogs?|arrears?)|free\s+of\s+active|single\s+offer|mandatory|ineligible\s+if|disqualifies|attendance\s*>=|backlogs?\s*<=|cgpa\s*>=|gpa\s*>=|unplaced\s+candidates?\s+only)\b/i.test(lower);
  const isTentative = /\b(?:tentative|interim\s+note|provisional\s+memo|subject\s+to\s+final)\b/i.test(lower);
  const isStudentRecordMarker = /\b(?:student\s+record|academic\s+record|student\s+profile|transcript|grade\s+sheet|candidate\s+profile|registry\s+record|placement\s+profile|fact\s+sheet|enrollment\s+record)\b/i.test(lower);
  const isNoiseMarker = /\b(?:cafeteria|canteen|parking|shuttle|bus\s+schedule|library\s+hours|sports\s+day|fest|hostel\s+menu|gym|weather|holiday\s+notice|alumni\s+reunion|wifi\s+maintenance|elevator|workshop\s+reminder)\b/i.test(lower);

  let authority: DocumentAuthority = 'noise';
  let isDraft = false;
  let isSpoof = false;
  let isWaiver = false;
  let waiverRejectedReason: string | undefined;

  let isStudentOfficialCorrection = false;
  if (spoofCheck.isSpoof && (isOfficialCorrection || isWaiverMention || isPolicyStatement)) {
    authority = 'rejected_spoof';
    isSpoof = true;
    waiverRejectedReason = spoofCheck.reason;
  } else if (isExplicitDraft && !isStudentRecordMarker) {
    authority = 'draft_policy';
    isDraft = true;
  } else if (
    isWaiverMention &&
    /\b(?:approved|granted|signed|authorized|sanctioned|dean|committee|tpo|registrar|director)\b/i.test(lower) &&
    !/\b(?:denied|rejected|pending|revoked|unapproved|not\s+approved)\b/i.test(lower)
  ) {
    authority = 'approved_waiver';
    isWaiver = true;
  } else if (isStudentRecordMarker) {
    authority = 'student_record';
    if (isOfficialCorrection) {
      isStudentOfficialCorrection = true;
    }
  } else if (isOfficialCorrection) {
    authority = 'official_correction';
  } else if (isTentative && isPolicyStatement) {
    authority = 'tentative_notice';
  } else if (isPolicyStatement && !isNoiseMarker) {
    authority = 'final_policy';
  } else if (isNoiseMarker) {
    authority = 'noise';
  } else {
    // Check if document looks like factual attributes for a single student
    const candidateFacts = extractStudentFactsFromDocument(doc.id, text);
    if (Object.keys(candidateFacts).length > 0 && (studentIds.length > 0 || studentNames.length > 0)) {
      authority = 'student_record';
      if (isOfficialCorrection) {
        isStudentOfficialCorrection = true;
      }
    } else if (isPolicyStatement) {
      authority = 'final_policy';
    } else {
      authority = 'noise';
    }
  }

  const authorityRank = isStudentOfficialCorrection ? AUTHORITY_RANK.official_correction : AUTHORITY_RANK[authority];

  let temporalStatus: DocumentTemporalStatus = 'undated_active';
  if (isExpired) {
    temporalStatus = 'expired';
  } else if (isFuture) {
    temporalStatus = 'future_effective';
  } else if (effectiveDate || issuedDate || expiryDate) {
    temporalStatus = 'active';
  }

  // Extract criteria ONLY from policy-like documents (never confuse student facts with policy!)
  const criteria: ExtractedCriterion[] =
    authority === 'official_correction' ||
    authority === 'final_policy' ||
    authority === 'tentative_notice' ||
    authority === 'draft_policy'
      ? extractCriteriaFromDocument(doc.id, text, authority, authorityRank, {
          issuedDate,
          effectiveDate,
          expiryDate,
          driveScope,
          supersedesIds,
        })
      : [];

  // Extract student facts ONLY from student records (never confuse policy statements with student facts!)
  const facts: Partial<ExtractedStudentFacts> =
    authority === 'student_record' ? extractStudentFactsFromDocument(doc.id, text) : {};

  // Parse waiver scope if approved waiver
  const waivedCriteria: CriterionKey[] = [];
  let waiverRelaxedCgpa: number | undefined;
  let waiverMaxBacklogs: number | undefined;
  if (isWaiver) {
    if (/\bcgpa\b/i.test(lower)) {
      waivedCriteria.push('min_cgpa');
      const rel = text.match(/(?:relax(?:ed|ing)|lower(?:ed|ing)|minimum|threshold|down|requirement|cutoff)[^.\n]{0,24}?\bto\s+(\d(?:\.\d{1,2})?)/i);
      if (rel && rel[1]) waiverRelaxedCgpa = parseFloat(rel[1]);
    }
    if (/\bbacklog/i.test(lower)) {
      waivedCriteria.push('max_backlogs');
      const mb = text.match(/(?:up\s+to|allow(?:ed|s)?|max(?:imum)?)\s+(\d+)\s+(?:active\s+)?backlog/i);
      if (mb && mb[1]) waiverMaxBacklogs = parseInt(mb[1], 10);
    }
    if (/\b(?:branch|department)\b/i.test(lower)) waivedCriteria.push('allowed_branches');
    if (/\battendance\b/i.test(lower)) waivedCriteria.push('min_attendance');
    if (/\b(?:offer|placed|one\s+offer|prior\s+offer)\b/i.test(lower)) waivedCriteria.push('max_active_offers');
    if (/\b(?:batch|graduation|cohort|year)\b/i.test(lower)) waivedCriteria.push('allowed_grad_years');
    if (/\b(?:disciplinary|probation|hold)\b/i.test(lower)) waivedCriteria.push('no_disciplinary_hold');
    if (/\binternship\b/i.test(lower)) waivedCriteria.push('internship_required');
  }

  let roleSummary = 'Unrelated informational notice';
  if (authority === 'rejected_spoof') roleSummary = `Rejected: ${waiverRejectedReason || 'unverified authority'}`;
  else if (authority === 'draft_policy') roleSummary = 'Draft proposal (cannot override final policy)';
  else if (authority === 'tentative_notice') roleSummary = 'Tentative memo (lower authority than final policy)';
  else if (authority === 'official_correction') {
    roleSummary = criteria.length > 0
      ? `Official correction (${criteria.map((c) => CRITERION_LABELS[c.criterion]).join(', ')})`
      : 'Official correction circular';
  } else if (authority === 'approved_waiver') {
    roleSummary = waivedCriteria.length > 0
      ? `Approved waiver (${waivedCriteria.map((w) => CRITERION_LABELS[w]).join(', ')})`
      : 'Approved exception / waiver';
  } else if (authority === 'final_policy') {
    roleSummary = criteria.length > 0
      ? `Final policy (${criteria.map((c) => CRITERION_LABELS[c.criterion]).join(', ')})`
      : 'Final policy document';
  } else if (authority === 'student_record') {
    const keys = Object.keys(facts);
    if (isStudentOfficialCorrection) {
      roleSummary = keys.length > 0
        ? `Official record correction (${keys.length} attributes)`
        : 'Official student record correction';
    } else {
      roleSummary = keys.length > 0 ? `Student fact record (${keys.length} attributes)` : 'Student profile record';
    }
  }

  if (isExpired) roleSummary = `Expired · ${roleSummary}`;
  else if (isFuture) roleSummary = `Future-effective · ${roleSummary}`;

  return {
    id: doc.id,
    content: doc.content,
    title,
    authority,
    authorityRank,
    temporalStatus,
    issuedDate,
    effectiveDate,
    expiryDate,
    driveScope,
    studentIds,
    studentNames,
    supersedesIds,
    supersededByIds: [],
    isDraft,
    isSpoof,
    isExpired,
    isFuture,
    isWaiver,
    waivedCriteria,
    waiverRelaxedCgpa,
    waiverMaxBacklogs,
    waiverTargetStudent: studentNames[0] || studentIds[0],
    waiverTargetDrive: driveScope,
    waiverRejectedReason,
    criteria,
    facts,
    roleSummary,
  };
}

function docMatchesStudent(doc: ParsedDocument, targetStudentId?: string, targetStudentName?: string): boolean {
  if (!targetStudentId && !targetStudentName) return true;

  const upperTargetId = targetStudentId?.toUpperCase();
  // 1. Strict student ID authority: if BOTH target and document specify a student ID, they MUST match.
  if (upperTargetId && doc.studentIds.length > 0) {
    return doc.studentIds.includes(upperTargetId);
  }
  if (upperTargetId && doc.content.toUpperCase().includes(upperTargetId)) {
    return true;
  }

  // 2. Strict student name matching (prevent first-name & surname-prefix collisions!)
  if (targetStudentName) {
    const lowerTarget = targetStudentName.trim().toLowerCase();
    const targetWords = lowerTarget.split(/\s+/);
    const isFullTarget = targetWords.length >= 2;
    const docLowerNames = doc.studentNames.map((n) => n.trim().toLowerCase());

    if (docLowerNames.length > 0) {
      // Exact full-name match wins unconditionally
      if (docLowerNames.some((n) => n === lowerTarget)) return true;

      if (isFullTarget) {
        // Target is "Aarav Mehta": reject any doc explicitly naming "Aarav Sharma" or any different full name
        const hasDifferentFullName = docLowerNames.some((n) => n.split(/\s+/).length >= 2 && n !== lowerTarget);
        if (hasDifferentFullName) return false;
        // Never allow ambiguous single-first-name fallback if full name is explicitly sought and content doesn't include full name
        return doc.content.toLowerCase().includes(lowerTarget);
      } else {
        // Target is single-name "Karan": reject any doc explicitly naming a different multi-word student like "Karan Singh"
        const hasDifferentFullName = docLowerNames.some((n) => n.split(/\s+/).length >= 2 && n !== lowerTarget);
        if (hasDifferentFullName) return false;
      }
    }

    if (doc.content.toLowerCase().includes(lowerTarget)) {
      if (isFullTarget) return true;
      // Ensure single-word match isn't immediately followed by a capitalized surname (e.g., "Karan Singh")
      const singleWordCheck = new RegExp(`\\b${targetWords[0]}\\b(?!\\s+[A-Z][a-z]+)`, 'i');
      return singleWordCheck.test(doc.content);
    }
  }

  // If document specifies a different student explicitly, reject match
  if (doc.studentIds.length > 0 || doc.studentNames.length > 0) return false;
  return false;
}

function docMatchesDrive(doc: ParsedDocument, targetDrive?: string): boolean {
  if (!doc.driveScope) return true; // General campus-wide policy applies to all drives
  if (!targetDrive) return true;
  const a = doc.driveScope.toLowerCase();
  const b = targetDrive.toLowerCase();
  return a === b || a.includes(b) || b.includes(a);
}

function criterionValuesEqual(c: CriterionKey, a: number | string[] | boolean, b: number | string[] | boolean): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    const sa = [...a].sort().join('|');
    const sb = [...b].sort().join('|');
    return sa === sb;
  }
  return a === b;
}

function formatCriterionValue(c: CriterionKey, v: number | string[] | boolean): string {
  if (c === 'min_cgpa') return `≥ ${v}`;
  if (c === 'max_backlogs') return v === 0 ? '0 (none)' : `≤ ${v}`;
  if (c === 'min_attendance') return `≥ ${v}%`;
  if (c === 'max_active_offers') return v === 0 ? '0 (unplaced)' : `≤ ${v}`;
  if (c === 'no_disciplinary_hold') return 'No active hold';
  if (c === 'internship_required') return 'Completed required';
  if (Array.isArray(v)) return v.join(', ');
  return String(v);
}

interface CoreEvalOutput {
  decision: DecisionValue;
  insufficiencyReason?: InsufficiencyReason;
  criteriaEvaluations: CriterionEvaluation[];
  conflicts: ConflictRecord[];
  activePolicyIds: Set<string>;
  matchedStudentDocIds: Set<string>;
  matchedWaiverDocIds: Set<string>;
  supersededMap: Map<string, string[]>;
  draftOverriddenPairs: Array<[string, string]>;
  explanation: string;
  reasoningSteps: string[];
  parsedDocs: ParsedDocument[];
  targetStudent?: string;
  targetDrive?: string;
  evaluationDate: string;
}

function evaluateCore(
  question: string,
  documents: PlacementDocument[],
  evaluationDate: string,
  preParsed?: ParsedDocument[]
): CoreEvalOutput {
  const target = extractQuestionTarget(question);
  const targetStudentLabel = target.studentName && target.studentId
    ? `${target.studentName} (${target.studentId})`
    : target.studentName || target.studentId;

  const parsedDocs: ParsedDocument[] = (preParsed || documents.map((d) => classifyDocument(d, evaluationDate))).map((d) => ({
    ...d,
    supersededByIds: [],
  }));

  const byId = new Map<string, ParsedDocument>(parsedDocs.map((d) => [d.id, d]));
  const supersededMap = new Map<string, string[]>();
  const draftOverriddenPairs: Array<[string, string]> = [];
  const reasoningSteps: string[] = [];

  // Handle ambiguity rules immediately (Rule 12)
  if (target.multiStudentAmbiguous) {
    return {
      decision: 'insufficient_info',
      insufficiencyReason: 'ambiguous_multi_student',
      criteriaEvaluations: [],
      conflicts: [],
      activePolicyIds: new Set(),
      matchedStudentDocIds: new Set(),
      matchedWaiverDocIds: new Set(),
      supersededMap,
      draftOverriddenPairs,
      explanation: 'The question refers to multiple students ambiguously. A single unambiguous eligibility decision cannot be supported without specifying one target student.',
      reasoningSteps: ['Detected ambiguous multi-student reference in question.', 'Stopped evaluation and returned insufficient_info.'],
      parsedDocs,
      targetStudent: targetStudentLabel,
      targetDrive: target.drive,
      evaluationDate,
    };
  }

  if (target.multiDriveAmbiguous) {
    return {
      decision: 'insufficient_info',
      insufficiencyReason: 'ambiguous_multi_drive',
      criteriaEvaluations: [],
      conflicts: [],
      activePolicyIds: new Set(),
      matchedStudentDocIds: new Set(),
      matchedWaiverDocIds: new Set(),
      supersededMap,
      draftOverriddenPairs,
      explanation: 'The question references multiple placement drives simultaneously. Because eligibility rules vary by drive, a single verdict cannot be established.',
      reasoningSteps: ['Detected ambiguous multi-drive reference in question.', 'Stopped evaluation and returned insufficient_info.'],
      parsedDocs,
      targetStudent: targetStudentLabel,
      targetDrive: target.drive,
      evaluationDate,
    };
  }

  // Mark explicit supersessions (only if superseding doc is valid, active, non-draft, non-spoof, and >= authority)
  const validAuthoritativePolicies = parsedDocs.filter(
    (d) =>
      (d.authority === 'official_correction' || d.authority === 'final_policy') &&
      !d.isExpired &&
      !d.isFuture &&
      !d.isSpoof &&
      !d.isDraft &&
      docMatchesDrive(d, target.drive)
  );

  for (const doc of validAuthoritativePolicies) {
    const isPartialOverride = /\b(?:other\s+(?:eligibility\s+)?clauses?\s+remain|all\s+other\s+(?:rules?|criteria|requirements?|clauses?)\s+remain|supersedes\s+[A-Za-z0-9_-]+\s+on\s+|only\s+(?:amends|revises|updates|changes))\b/i.test(
      doc.content
    );
    for (const oldId of doc.supersedesIds) {
      const targetOld = byId.get(oldId) || parsedDocs.find((p) => p.id.toLowerCase() === oldId.toLowerCase());
      if (!targetOld) continue;
      if (doc.authorityRank >= targetOld.authorityRank && !targetOld.isExpired && !targetOld.isFuture) {
        if (!targetOld.supersededByIds.includes(doc.id)) {
          targetOld.supersededByIds.push(doc.id);
        }
        const prev = supersededMap.get(targetOld.id) || [];
        if (!prev.includes(doc.id)) supersededMap.set(targetOld.id, [...prev, doc.id]);
        // Only mark the entire document superseded when it is a full replacement;
        // partial corrigenda override only matching criteria via authority ranking.
        if (!isPartialOverride) {
          targetOld.temporalStatus = 'superseded';
        }
      }
    }
  }

  // Note draft documents overridden by final policies
  const draftDocs = parsedDocs.filter((d) => d.authority === 'draft_policy' || d.authority === 'tentative_notice');
  const activeFinalDocs = validAuthoritativePolicies.filter((d) => d.temporalStatus !== 'superseded');

  for (const draft of draftDocs) {
    for (const fin of activeFinalDocs) {
      const overlaps = draft.criteria.some((dc) => fin.criteria.some((fc) => fc.criterion === dc.criterion));
      if (overlaps) draftOverriddenPairs.push([fin.id, draft.id]);
    }
  }

  // Aggregate student facts for the target student (ignore expired/future/spoofed student records)
  const allStudentDocs = parsedDocs.filter(
    (d) => d.authority === 'student_record' && !d.isExpired && !d.isFuture && !d.isSpoof
  );
  const matchedStudentDocs = allStudentDocs.filter((d) => docMatchesStudent(d, target.studentId, target.studentName));
  const matchedStudentDocIds = new Set<string>(matchedStudentDocs.map((d) => d.id));

  // If no explicit student in question and exactly 1 student doc exists, bind to it
  let effectiveStudentDocs = matchedStudentDocs;
  if (!target.studentId && !target.studentName && allStudentDocs.length === 1) {
    effectiveStudentDocs = allStudentDocs;
    matchedStudentDocIds.add(allStudentDocs[0].id);
  }

  const studentFacts: ExtractedStudentFacts = { factDocIds: {} };
  const studentFactConflicts: Partial<Record<CriterionKey, { docIds: string[]; values: string[] }>> = {};
  const studentFactWinnerDoc = new Map<CriterionKey, ParsedDocument>();

  const docSupersedesId = (winner: ParsedDocument, loserId: string) =>
    winner.supersedesIds.some((sid) => sid.toLowerCase() === loserId.toLowerCase());

  const recordFact = <K extends keyof Omit<ExtractedStudentFacts, 'factDocIds' | 'studentId' | 'studentName'>>(
    key: K,
    criterionKey: CriterionKey,
    val: NonNullable<ExtractedStudentFacts[K]>,
    doc: ParsedDocument
  ) => {
    const existing = studentFacts[key];
    const existingIds = studentFacts.factDocIds[criterionKey] || [];
    const existingWinner = studentFactWinnerDoc.get(criterionKey);

    if (existing === undefined || !existingWinner) {
      studentFacts[key] = val;
      studentFacts.factDocIds[criterionKey] = [doc.id];
      studentFactWinnerDoc.set(criterionKey, doc);
      return;
    }

    // If a new doc strictly outranks the current winner (or explicitly supersedes at >= rank), replace unconditionally
    const newBeatsExisting =
      doc.authorityRank > existingWinner.authorityRank ||
      (doc.authorityRank >= existingWinner.authorityRank && docSupersedesId(doc, existingWinner.id)) ||
      (doc.authorityRank >= 50 &&
        existingWinner.authorityRank >= 50 &&
        doc.issuedDate !== undefined &&
        existingWinner.issuedDate !== undefined &&
        doc.issuedDate > existingWinner.issuedDate);

    const existingBeatsNew =
      existingWinner.authorityRank > doc.authorityRank ||
      (existingWinner.authorityRank >= doc.authorityRank && docSupersedesId(existingWinner, doc.id)) ||
      (existingWinner.authorityRank >= 50 &&
        doc.authorityRank >= 50 &&
        existingWinner.issuedDate !== undefined &&
        doc.issuedDate !== undefined &&
        existingWinner.issuedDate > doc.issuedDate);

    if (newBeatsExisting) {
      for (const oldId of existingIds) {
        if (oldId === doc.id) continue;
        const oldDoc = byId.get(oldId);
        if (oldDoc && !oldDoc.supersededByIds.includes(doc.id)) oldDoc.supersededByIds.push(doc.id);
        const prev = supersededMap.get(oldId) || [];
        if (!prev.includes(doc.id)) supersededMap.set(oldId, [...prev, doc.id]);
      }
      studentFacts[key] = val;
      studentFacts.factDocIds[criterionKey] = [doc.id];
      studentFactWinnerDoc.set(criterionKey, doc);
      delete studentFactConflicts[criterionKey];
    } else if (existingBeatsNew) {
      if (!doc.supersededByIds.includes(existingWinner.id)) doc.supersededByIds.push(existingWinner.id);
      const prev = supersededMap.get(doc.id) || [];
      if (!prev.includes(existingWinner.id)) supersededMap.set(doc.id, [...prev, existingWinner.id]);
    } else if (existing === val) {
      if (!existingIds.includes(doc.id)) studentFacts.factDocIds[criterionKey] = [...existingIds, doc.id];
    } else {
      // Equal authority with no valid supersession rule -> unresolved conflict
      studentFactConflicts[criterionKey] = {
        docIds: existingIds.includes(doc.id) ? existingIds : [...existingIds, doc.id],
        values: [String(existing), String(val)],
      };
      if (!existingIds.includes(doc.id)) studentFacts.factDocIds[criterionKey] = [...existingIds, doc.id];
    }
  };

  for (const sdoc of effectiveStudentDocs) {
    if (sdoc.facts.cgpa !== undefined) recordFact('cgpa', 'min_cgpa', sdoc.facts.cgpa, sdoc);
    if (sdoc.facts.activeBacklogs !== undefined) recordFact('activeBacklogs', 'max_backlogs', sdoc.facts.activeBacklogs, sdoc);
    if (sdoc.facts.branch !== undefined) recordFact('branch', 'allowed_branches', sdoc.facts.branch, sdoc);
    if (sdoc.facts.attendance !== undefined) recordFact('attendance', 'min_attendance', sdoc.facts.attendance, sdoc);
    if (sdoc.facts.activeOffers !== undefined) recordFact('activeOffers', 'max_active_offers', sdoc.facts.activeOffers, sdoc);
    if (sdoc.facts.gradYear !== undefined) recordFact('gradYear', 'allowed_grad_years', sdoc.facts.gradYear, sdoc);
    if (sdoc.facts.disciplinaryHold !== undefined) recordFact('disciplinaryHold', 'no_disciplinary_hold', sdoc.facts.disciplinaryHold, sdoc);
    if (sdoc.facts.internshipCompleted !== undefined) recordFact('internshipCompleted', 'internship_required', sdoc.facts.internshipCompleted, sdoc);
  }

  // Gather active approved waivers for target student & drive
  const matchedWaivers = parsedDocs.filter(
    (d) =>
      d.authority === 'approved_waiver' &&
      !d.isExpired &&
      !d.isFuture &&
      !d.isSpoof &&
      docMatchesStudent(d, target.studentId, target.studentName) &&
      docMatchesDrive(d, target.drive)
  );
  const matchedWaiverDocIds = new Set<string>(matchedWaivers.map((d) => d.id));

  // Group all active policy criteria by criterion key
  const criteriaByKey = new Map<CriterionKey, ExtractedCriterion[]>();
  const activePolicyIds = new Set<string>();

  for (const pdoc of activeFinalDocs) {
    for (const c of pdoc.criteria) {
      const list = criteriaByKey.get(c.criterion) || [];
      list.push(c);
      criteriaByKey.set(c.criterion, list);
      activePolicyIds.add(pdoc.id);
    }
  }

  // Resolve precedence per criterion (drive-specific > general > higher authorityRank > later issuedDate)
  const resolvedCriteria = new Map<CriterionKey, ExtractedCriterion>();
  const conflicts: ConflictRecord[] = [];
  const unresolvedConflictCriteria = new Map<CriterionKey, ExtractedCriterion[]>();

  for (const [key, list] of criteriaByKey.entries()) {
    // 1. Prefer drive-specific scope if target drive matches
    let candidates = list;
    if (target.drive) {
      const specific = list.filter((c) => c.driveScope && docMatchesDrive(byId.get(c.sourceDocId)!, target.drive));
      if (specific.length > 0) {
        const general = list.filter((c) => !c.driveScope);
        for (const g of general) {
          const prev = supersededMap.get(g.sourceDocId) || [];
          const winnerId = specific[0].sourceDocId;
          if (!prev.includes(winnerId)) supersededMap.set(g.sourceDocId, [...prev, winnerId]);
        }
        candidates = specific;
      }
    }

    // 2. Highest authority rank wins (official_correction 50 > final_policy 40)
    const maxRank = Math.max(...candidates.map((c) => c.authorityRank));
    const topRank = candidates.filter((c) => c.authorityRank === maxRank);
    if (topRank.length < candidates.length) {
      const winner = topRank[0];
      const losers = candidates.filter((c) => c.authorityRank < maxRank);
      for (const l of losers) {
        const lDoc = byId.get(l.sourceDocId);
        if (lDoc && !lDoc.supersededByIds.includes(winner.sourceDocId)) {
          lDoc.supersededByIds.push(winner.sourceDocId);
        }
        const prev = supersededMap.get(l.sourceDocId) || [];
        if (!prev.includes(winner.sourceDocId)) supersededMap.set(l.sourceDocId, [...prev, winner.sourceDocId]);
      }
      conflicts.push({
        criterion: key,
        label: CRITERION_LABELS[key],
        docIds: candidates.map((c) => c.sourceDocId),
        values: candidates.map((c) => formatCriterionValue(key, c.value)),
        resolved: true,
        resolutionRule: 'Official correction overrides earlier policy record',
        winnerDocId: winner.sourceDocId,
        loserDocIds: losers.map((l) => l.sourceDocId),
      });
    }

    // 3. Check if distinct values remain among top-rank candidates
    const uniqueValues: ExtractedCriterion[] = [];
    for (const c of topRank) {
      if (!uniqueValues.some((u) => criterionValuesEqual(key, u.value, c.value))) {
        uniqueValues.push(c);
      }
    }

    if (uniqueValues.length === 1) {
      resolvedCriteria.set(key, topRank[0]);
    } else {
      // Check if an explicit later issuedDate resolves it ONLY when one is strictly an official_correction
      const hasIssuedAll = topRank.every((c) => c.issuedDate !== undefined);
      if (maxRank >= 50 && hasIssuedAll) {
        const sorted = [...topRank].sort((a, b) => (b.issuedDate || '').localeCompare(a.issuedDate || ''));
        if (sorted[0].issuedDate !== sorted[1].issuedDate) {
          resolvedCriteria.set(key, sorted[0]);
          const losers = sorted.slice(1);
          conflicts.push({
            criterion: key,
            label: CRITERION_LABELS[key],
            docIds: sorted.map((c) => c.sourceDocId),
            values: sorted.map((c) => formatCriterionValue(key, c.value)),
            resolved: true,
            resolutionRule: 'Later-dated official correction supersedes earlier correction',
            winnerDocId: sorted[0].sourceDocId,
            loserDocIds: losers.map((l) => l.sourceDocId),
          });
          continue;
        }
      }

      // Unresolved equal-authority conflict! (Rule 5)
      unresolvedConflictCriteria.set(key, topRank);
      conflicts.push({
        criterion: key,
        label: CRITERION_LABELS[key],
        docIds: Array.from(new Set(topRank.map((c) => c.sourceDocId))),
        values: topRank.map((c) => formatCriterionValue(key, c.value)),
        resolved: false,
        loserDocIds: [],
      });
    }
  }

  reasoningSteps.push(`Evaluation reference date: ${evaluationDate}.`);
  if (targetStudentLabel) reasoningSteps.push(`Target student identified: ${targetStudentLabel}.`);
  if (target.drive) reasoningSteps.push(`Target placement drive: ${target.drive}.`);
  const ignoredDrafts = parsedDocs.filter((d) => d.authority === 'draft_policy' || d.authority === 'tentative_notice');
  if (ignoredDrafts.length > 0) {
    reasoningSteps.push(`Ignored ${ignoredDrafts.length} draft/tentative record(s): ${ignoredDrafts.map((d) => d.id).join(', ')}.`);
  }
  const ignoredExpired = parsedDocs.filter((d) => d.isExpired);
  if (ignoredExpired.length > 0) {
    reasoningSteps.push(`Excluded ${ignoredExpired.length} expired policy record(s): ${ignoredExpired.map((d) => d.id).join(', ')}.`);
  }
  const ignoredFuture = parsedDocs.filter((d) => d.isFuture);
  if (ignoredFuture.length > 0) {
    reasoningSteps.push(`Excluded ${ignoredFuture.length} future-effective record(s): ${ignoredFuture.map((d) => d.id).join(', ')}.`);
  }
  const rejectedSpoofs = parsedDocs.filter((d) => d.isSpoof);
  if (rejectedSpoofs.length > 0) {
    reasoningSteps.push(`Blocked ${rejectedSpoofs.length} unverified/spoofed record(s): ${rejectedSpoofs.map((d) => d.id).join(', ')}.`);
  }

  // No active policies at all?
  if (resolvedCriteria.size === 0 && unresolvedConflictCriteria.size === 0) {
    return {
      decision: 'insufficient_info',
      insufficiencyReason: 'no_active_policy',
      criteriaEvaluations: [],
      conflicts,
      activePolicyIds,
      matchedStudentDocIds,
      matchedWaiverDocIds,
      supersededMap,
      draftOverriddenPairs,
      explanation: 'No valid, active, authoritative placement policy criteria were found to establish eligibility (drafts, expired policies, future-effective policies, and unverified notices cannot establish rules).',
      reasoningSteps: [...reasoningSteps, 'No active authoritative criteria remain after filtering.'],
      parsedDocs,
      targetStudent: targetStudentLabel,
      targetDrive: target.drive,
      evaluationDate,
    };
  }

  // Evaluate every resolved criterion and every conflicting criterion
  const evaluations: CriterionEvaluation[] = [];

  // First handle resolved criteria
  for (const [key, req] of resolvedCriteria.entries()) {
    const label = CRITERION_LABELS[key];
    const reqDisplay = formatCriterionValue(key, req.value);
    const matchingWaiver = matchedWaivers.find((w) => w.waivedCriteria.includes(key));
    const factDocs = studentFacts.factDocIds[key] || [];
    const policyDocs = [req.sourceDocId];

    // Check student fact conflict
    if (studentFactConflicts[key]) {
      evaluations.push({
        criterion: key,
        label,
        status: 'conflict',
        requiredDisplay: reqDisplay,
        actualDisplay: studentFactConflicts[key]!.values.join(' vs '),
        policyDocIds: policyDocs,
        factDocIds: studentFactConflicts[key]!.docIds,
        waiverDocIds: [],
        conflictDocIds: studentFactConflicts[key]!.docIds,
        note: 'Conflicting student fact records found with equal authority.',
      });
      continue;
    }

    if (key === 'min_cgpa') {
      const actual = studentFacts.cgpa;
      const threshold = req.value as number;
      if (actual === undefined) {
        if (matchingWaiver && matchingWaiver.waiverRelaxedCgpa === undefined) {
          evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: 'Waived', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives CGPA rule.` });
        } else {
          evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Student CGPA not found in authoritative records.' });
        }
      } else if (actual >= threshold) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: actual.toFixed(2), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `CGPA ${actual} meets minimum ${threshold}.` });
      } else if (matchingWaiver && (matchingWaiver.waiverRelaxedCgpa === undefined || actual >= matchingWaiver.waiverRelaxedCgpa)) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: actual.toFixed(2), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} overrides CGPA cutoff ${threshold}.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: actual.toFixed(2), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `CGPA ${actual} is below required ${threshold}.` });
      }
    } else if (key === 'max_backlogs') {
      const actual = studentFacts.activeBacklogs;
      const maxAllowed = req.value as number;
      if (actual === undefined) {
        if (matchingWaiver && matchingWaiver.waiverMaxBacklogs === undefined) {
          evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: 'Waived', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives backlog restriction.` });
        } else {
          evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Active backlog count not found.' });
        }
      } else if (actual <= maxAllowed) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `${actual} active backlogs within limit of ${maxAllowed}.` });
      } else if (matchingWaiver && (matchingWaiver.waiverMaxBacklogs === undefined || actual <= matchingWaiver.waiverMaxBacklogs)) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} permits active backlog exception.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `${actual} active backlogs exceeds allowed maximum ${maxAllowed}.` });
      }
    } else if (key === 'allowed_branches') {
      const actual = studentFacts.branch;
      const allowed = req.value as string[];
      if (actual === undefined) {
        evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Student branch not found.' });
      } else if (allowed.includes(actual)) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: actual, policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `Branch ${actual} is included in eligible list.` });
      } else if (matchingWaiver) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: actual, policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives branch restriction.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: actual, policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `Branch ${actual} is not in allowed branches (${allowed.join(', ')}).` });
      }
    } else if (key === 'min_attendance') {
      const actual = studentFacts.attendance;
      const threshold = req.value as number;
      if (actual === undefined) {
        evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Student attendance not found.' });
      } else if (actual >= threshold) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: `${actual}%`, policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `Attendance ${actual}% meets minimum ${threshold}%.` });
      } else if (matchingWaiver) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: `${actual}%`, policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives attendance threshold.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: `${actual}%`, policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `Attendance ${actual}% is below required ${threshold}%.` });
      }
    } else if (key === 'max_active_offers') {
      const actual = studentFacts.activeOffers;
      const maxAllowed = req.value as number;
      if (actual === undefined) {
        evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Prior active offer count not found.' });
      } else if (actual <= maxAllowed) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `${actual} prior offers within cap of ${maxAllowed}.` });
      } else if (matchingWaiver) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} overrides offer cap.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `${actual} prior offer(s) exceeds limit of ${maxAllowed}.` });
      }
    } else if (key === 'allowed_grad_years') {
      const actual = studentFacts.gradYear;
      const allowed = req.value as string[];
      if (actual === undefined) {
        evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Graduation cohort not found.' });
      } else if (allowed.includes(String(actual))) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `Cohort ${actual} is eligible.` });
      } else if (matchingWaiver) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives graduation cohort.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: String(actual), policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: `Cohort ${actual} does not match ${allowed.join(', ')}.` });
      }
    } else if (key === 'no_disciplinary_hold') {
      const actual = studentFacts.disciplinaryHold;
      if (actual === undefined) {
        evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Disciplinary standing not recorded.' });
      } else if (!actual) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: 'Clean', policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: 'No active disciplinary hold.' });
      } else if (matchingWaiver) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: 'Active hold', policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives disciplinary hold.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: 'Active hold', policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: 'Active disciplinary hold disqualifies student.' });
      }
    } else if (key === 'internship_required') {
      const actual = studentFacts.internshipCompleted;
      if (actual === undefined) {
        evaluations.push({ criterion: key, label, status: 'missing_fact', requiredDisplay: reqDisplay, actualDisplay: 'Missing', policyDocIds: policyDocs, factDocIds: [], waiverDocIds: [], conflictDocIds: [], note: 'Internship completion record missing.' });
      } else if (actual) {
        evaluations.push({ criterion: key, label, status: 'pass', requiredDisplay: reqDisplay, actualDisplay: 'Completed', policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: 'Mandatory internship completed.' });
      } else if (matchingWaiver) {
        evaluations.push({ criterion: key, label, status: 'waived', requiredDisplay: reqDisplay, actualDisplay: 'Not completed', policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [matchingWaiver.id], conflictDocIds: [], note: `Approved waiver ${matchingWaiver.id} waives internship requirement.` });
      } else {
        evaluations.push({ criterion: key, label, status: 'fail', requiredDisplay: reqDisplay, actualDisplay: 'Not completed', policyDocIds: policyDocs, factDocIds: factDocs, waiverDocIds: [], conflictDocIds: [], note: 'Mandatory internship not completed.' });
      }
    }
  }

  // Evaluate unresolved conflicting criteria
  for (const [key, group] of unresolvedConflictCriteria.entries()) {
    const label = CRITERION_LABELS[key];
    const conflictDocIds = Array.from(new Set(group.map((g) => g.sourceDocId)));
    const matchingWaiver = matchedWaivers.find((w) => w.waivedCriteria.includes(key));
    const factDocs = studentFacts.factDocIds[key] || [];
    const valuesDisplay = group.map((g) => formatCriterionValue(key, g.value)).join(' vs ');

    if (matchingWaiver) {
      evaluations.push({
        criterion: key,
        label,
        status: 'waived',
        requiredDisplay: valuesDisplay,
        actualDisplay: 'Waived',
        policyDocIds: conflictDocIds,
        factDocIds: factDocs,
        waiverDocIds: [matchingWaiver.id],
        conflictDocIds: [],
        note: `Approved waiver ${matchingWaiver.id} bypasses conflicting policy clauses.`,
      });
      continue;
    }

    // Check if the student passes ALL or fails ALL conflicting bounds!
    let status: CriterionEvaluation['status'] = 'conflict';
    let actualDisplay = 'Unresolved';
    if (key === 'min_cgpa' && studentFacts.cgpa !== undefined) {
      actualDisplay = studentFacts.cgpa.toFixed(2);
      const vals = group.map((g) => g.value as number);
      if (studentFacts.cgpa >= Math.max(...vals)) status = 'pass';
      else if (studentFacts.cgpa < Math.min(...vals)) status = 'fail';
    } else if (key === 'max_backlogs' && studentFacts.activeBacklogs !== undefined) {
      actualDisplay = String(studentFacts.activeBacklogs);
      const vals = group.map((g) => g.value as number);
      if (studentFacts.activeBacklogs <= Math.min(...vals)) status = 'pass';
      else if (studentFacts.activeBacklogs > Math.max(...vals)) status = 'fail';
    } else if (key === 'min_attendance' && studentFacts.attendance !== undefined) {
      actualDisplay = `${studentFacts.attendance}%`;
      const vals = group.map((g) => g.value as number);
      if (studentFacts.attendance >= Math.max(...vals)) status = 'pass';
      else if (studentFacts.attendance < Math.min(...vals)) status = 'fail';
    } else if (key === 'allowed_branches' && studentFacts.branch !== undefined) {
      actualDisplay = studentFacts.branch;
      const lists = group.map((g) => g.value as string[]);
      if (lists.every((l) => l.includes(studentFacts.branch!))) status = 'pass';
      else if (lists.every((l) => !l.includes(studentFacts.branch!))) status = 'fail';
    } else if (key === 'max_active_offers' && studentFacts.activeOffers !== undefined) {
      actualDisplay = String(studentFacts.activeOffers);
      const vals = group.map((g) => g.value as number);
      if (studentFacts.activeOffers <= Math.min(...vals)) status = 'pass';
      else if (studentFacts.activeOffers > Math.max(...vals)) status = 'fail';
    }

    evaluations.push({
      criterion: key,
      label,
      status,
      requiredDisplay: valuesDisplay,
      actualDisplay,
      policyDocIds: conflictDocIds,
      factDocIds: factDocs,
      waiverDocIds: [],
      conflictDocIds: status === 'conflict' ? conflictDocIds : [],
      note:
        status === 'pass'
          ? `Student satisfies all conflicting bounds (${valuesDisplay}).`
          : status === 'fail'
          ? `Student fails all conflicting bounds (${valuesDisplay}).`
          : `Unresolved equal-authority conflict between ${conflictDocIds.join(' and ')} (${valuesDisplay}).`,
    });
  }

  // Final deterministic verdict (Rule 3, Rule 4, Rule 5)
  const failed = evaluations.filter((e) => e.status === 'fail');
  const conflicted = evaluations.filter((e) => e.status === 'conflict');
  const missing = evaluations.filter((e) => e.status === 'missing_fact');

  let decision: DecisionValue;
  let insufficiencyReason: InsufficiencyReason | undefined;
  let explanation = '';

  if (failed.length > 0) {
    decision = 'ineligible';
    const primary = failed[0];
    explanation = `${targetStudentLabel || 'The student'} is ineligible because ${primary.label.toLowerCase()} is not satisfied: ${primary.note}`;
    if (failed.length > 1) {
      explanation += ` (${failed.length - 1} additional disqualifying criterion also failed.)`;
    }
    reasoningSteps.push(`Proven disqualifying condition on ${primary.label} (${primary.policyDocIds.join(', ')} + ${primary.factDocIds.join(', ')}).`);
  } else if (conflicted.length > 0) {
    decision = 'insufficient_info';
    insufficiencyReason = 'unresolved_conflict';
    const primary = conflicted[0];
    explanation = `Cannot determine eligibility due to unresolved equal-authority conflicting evidence on ${primary.label}: ${primary.note}`;
    reasoningSteps.push(`Unresolved conflict detected on ${primary.label}: ${primary.conflictDocIds.join(' vs ')}.`);
  } else if (missing.length > 0) {
    decision = 'insufficient_info';
    insufficiencyReason = effectiveStudentDocs.length === 0 ? 'missing_student_record' : 'missing_evidence';
    const names = missing.map((m) => m.label).join(', ');
    explanation = `Insufficient authoritative evidence to verify eligibility. Missing student fact(s) required by active policy: ${names}.`;
    reasoningSteps.push(`Missing required student evidence for: ${names}.`);
  } else {
    decision = 'eligible';
    const waivedCount = evaluations.filter((e) => e.status === 'waived').length;
    explanation = waivedCount > 0
      ? `${targetStudentLabel || 'The student'} is eligible: all active authoritative criteria are satisfied with ${waivedCount} approved waiver(s) applied.`
      : `${targetStudentLabel || 'The student'} is eligible: all ${evaluations.length} active authoritative policy criterion/criteria are verified and satisfied.`;
    reasoningSteps.push(`All ${evaluations.length} active criterion/criteria verified as pass or approved waiver.`);
  }

  return {
    decision,
    insufficiencyReason,
    criteriaEvaluations: evaluations,
    conflicts,
    activePolicyIds,
    matchedStudentDocIds,
    matchedWaiverDocIds,
    supersededMap,
    draftOverriddenPairs,
    explanation,
    reasoningSteps,
    parsedDocs,
    targetStudent: targetStudentLabel,
    targetDrive: target.drive,
    evaluationDate,
  };
}

/**
 * Exact minimal sufficient evidence selector (max 5 unique IDs).
 * Prioritizes smallest provable subsets and excludes irrelevant documents.
 */
function selectMinimalEvidence(core: CoreEvalOutput, validIds: Set<string>): { evidence: string[]; candidateCount: number } {
  // 1. Ambiguous multi-student or multi-drive questions: return minimal context (up to 2 policy/record anchors)
  if (core.insufficiencyReason === 'ambiguous_multi_student' || core.insufficiencyReason === 'ambiguous_multi_drive') {
    const anchors: string[] = [];
    for (const d of core.parsedDocs) {
      if ((d.authority === 'final_policy' || d.authority === 'official_correction' || d.authority === 'student_record') && !d.isExpired && !d.isFuture) {
        anchors.push(d.id);
        if (anchors.length >= 2) break;
      }
    }
    return { evidence: sanitizeEvidenceOutput(anchors, validIds), candidateCount: anchors.length };
  }

  // 2. Proven disqualifier => smallest pair [policyDoc, studentFactDoc] (plus 1 if multi-doc)
  if (core.decision === 'ineligible') {
    const failed = core.criteriaEvaluations.filter((e) => e.status === 'fail');
    const best = failed
      .map((f) => {
        const set = Array.from(new Set([...f.policyDocIds, ...f.factDocIds]));
        return set;
      })
      .sort((a, b) => a.length - b.length)[0];
    if (best) {
      return {
        evidence: sanitizeEvidenceOutput(best, validIds),
        candidateCount: failed.reduce((acc, f) => acc + f.policyDocIds.length + f.factDocIds.length, 0),
      };
    }
  }

  // 3. Unresolved equal-authority conflict => exact conflicting policy pair + student doc if value-dependent
  if (core.decision === 'insufficient_info' && core.insufficiencyReason === 'unresolved_conflict') {
    const conf = core.criteriaEvaluations.filter((e) => e.status === 'conflict');
    if (conf.length > 0) {
      const primary = conf[0];
      const set = Array.from(new Set([...primary.conflictDocIds, ...primary.factDocIds]));
      return {
        evidence: sanitizeEvidenceOutput(set.slice(0, LIMITS.MAX_EVIDENCE_IDS), validIds),
        candidateCount: set.length,
      };
    }
  }

  // 4. Missing evidence => active policy doc(s) requiring missing attribute + student anchor doc if present
  if (core.decision === 'insufficient_info' && (core.insufficiencyReason === 'missing_evidence' || core.insufficiencyReason === 'missing_student_record')) {
    const missing = core.criteriaEvaluations.filter((e) => e.status === 'missing_fact');
    const set = new Set<string>();
    for (const m of missing) {
      for (const p of m.policyDocIds) set.add(p);
    }
    // Include student record anchor if one exists so reader sees it lacks the required field
    const firstStudentDoc = Array.from(core.matchedStudentDocIds)[0];
    if (firstStudentDoc && set.size < LIMITS.MAX_EVIDENCE_IDS) set.add(firstStudentDoc);
    return {
      evidence: sanitizeEvidenceOutput(Array.from(set), validIds),
      candidateCount: set.size,
    };
  }

  // 5. No active policy => return empty array or draft/expired/spoof doc that fails to establish policy
  if (core.decision === 'insufficient_info' && core.insufficiencyReason === 'no_active_policy') {
    const candidate = core.parsedDocs.find((d) => d.isExpired || d.isFuture || d.isDraft || d.isSpoof);
    const ids = candidate ? [candidate.id] : [];
    return {
      evidence: sanitizeEvidenceOutput(ids, validIds),
      candidateCount: core.parsedDocs.length,
    };
  }

  // 6. Eligible => Exact set cover of all active policy criteria, student facts, and applied waivers (minimized, max 5)
  const requiredSet = new Set<string>();
  const candidatePool = new Set<string>();

  for (const e of core.criteriaEvaluations) {
    for (const p of e.policyDocIds) candidatePool.add(p);
    for (const f of e.factDocIds) candidatePool.add(f);
    for (const w of e.waiverDocIds) candidatePool.add(w);
  }

  // Exact combinatorial BFS for smallest subset that covers every evaluation's policy + fact (or waiver)
  const evalNeeds = core.criteriaEvaluations.map((e) => ({
    policy: new Set(e.policyDocIds),
    fact: new Set(e.factDocIds),
    waiver: new Set(e.waiverDocIds),
    isWaived: e.status === 'waived',
  }));

  const poolArr = Array.from(candidatePool);

  const satisfiesAll = (subset: string[]): boolean => {
    const s = new Set(subset);
    for (const need of evalNeeds) {
      const hasPolicy = Array.from(need.policy).some((id) => s.has(id));
      const hasWaiver = !need.isWaived || Array.from(need.waiver).some((id) => s.has(id));
      const hasFact = need.fact.size === 0 || Array.from(need.fact).some((id) => s.has(id));
      if (!hasPolicy || !hasWaiver || !hasFact) return false;
    }
    return true;
  };

  // Search sizes 1..5 cleanly
  if (poolArr.length <= 16) {
    for (let k = 1; k <= Math.min(LIMITS.MAX_EVIDENCE_IDS, poolArr.length); k++) {
      const found = findCombination(poolArr, k, satisfiesAll);
      if (found) {
        return {
          evidence: sanitizeEvidenceOutput(found, validIds),
          candidateCount: poolArr.length,
        };
      }
    }
  }

  // Greedy fallback when pool is unusually large
  for (const e of core.criteriaEvaluations) {
    if (e.policyDocIds[0]) requiredSet.add(e.policyDocIds[0]);
    if (e.factDocIds[0]) requiredSet.add(e.factDocIds[0]);
    if (e.status === 'waived' && e.waiverDocIds[0]) requiredSet.add(e.waiverDocIds[0]);
  }
  return {
    evidence: sanitizeEvidenceOutput(Array.from(requiredSet), validIds),
    candidateCount: poolArr.length,
  };
}

function findCombination(
  items: string[],
  size: number,
  predicate: (subset: string[]) => boolean
): string[] | null {
  const chosen: string[] = [];
  let iterations = 0;
  const maxIterations = 8000;

  const dfs = (start: number): string[] | null => {
    if (iterations++ > maxIterations) return null;
    if (chosen.length === size) {
      return predicate(chosen) ? [...chosen] : null;
    }
    for (let i = start; i <= items.length - (size - chosen.length); i++) {
      chosen.push(items[i]);
      const res = dfs(i + 1);
      if (res) return res;
      chosen.pop();
    }
    return null;
  };

  return dfs(0);
}

function buildGraph(core: CoreEvalOutput, evidenceSet: Set<string>): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const tierFor = (a: DocumentAuthority): number => {
    switch (a) {
      case 'official_correction': return 0;
      case 'approved_waiver': return 1;
      case 'final_policy': return 2;
      case 'tentative_notice':
      case 'draft_policy': return 3;
      case 'student_record': return 4;
      case 'rejected_spoof':
      case 'noise': return 5;
    }
  };

  // Focus graph on relevant docs + evidence + key overridden/expired/spoofed docs (cap at 14 nodes for visual clarity)
  const importantIds = new Set<string>(evidenceSet);
  for (const d of core.parsedDocs) {
    if (
      d.authority === 'official_correction' ||
      d.authority === 'approved_waiver' ||
      d.authority === 'final_policy' ||
      d.authority === 'draft_policy' ||
      d.authority === 'rejected_spoof' ||
      core.matchedStudentDocIds.has(d.id) ||
      d.isExpired ||
      d.isFuture
    ) {
      if (importantIds.size < 16) importantIds.add(d.id);
    }
  }

  const nodes: GraphNode[] = core.parsedDocs
    .filter((d) => importantIds.has(d.id))
    .map((d) => ({
      id: d.id,
      label: d.id,
      authority: d.authority,
      temporalStatus: d.temporalStatus,
      inEvidence: evidenceSet.has(d.id),
      roleSummary: d.roleSummary,
      tier: tierFor(d.authority),
    }));

  const nodeIdSet = new Set(nodes.map((n) => n.id));
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();

  const pushEdge = (source: string, target: string, type: GraphEdge['type'], label: string) => {
    if (!nodeIdSet.has(source) || !nodeIdSet.has(target) || source === target) return;
    const key = `${source}->${target}:${type}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ id: key, source, target, type, label });
  };

  // Supersedes edges
  for (const [oldId, newIds] of core.supersededMap.entries()) {
    for (const newId of newIds) {
      pushEdge(newId, oldId, 'supersedes', 'supersedes');
    }
  }

  // Draft overrides
  for (const [finId, draftId] of core.draftOverriddenPairs) {
    pushEdge(finId, draftId, 'overrides_draft', 'overrides draft');
  }

  // Conflicts
  for (const c of core.conflicts) {
    if (!c.resolved && c.docIds.length >= 2) {
      for (let i = 0; i < c.docIds.length - 1; i++) {
        pushEdge(c.docIds[i], c.docIds[i + 1], 'contradicts', 'conflicts');
      }
    }
  }

  // Waivers & supports
  for (const ev of core.criteriaEvaluations) {
    for (const w of ev.waiverDocIds) {
      for (const p of ev.policyDocIds) {
        pushEdge(w, p, 'waives', 'waives clause');
      }
    }
    for (const f of ev.factDocIds) {
      for (const p of ev.policyDocIds) {
        if (evidenceSet.has(f) && evidenceSet.has(p)) {
          pushEdge(f, p, 'supports', 'evaluated against');
        }
      }
    }
  }

  return { nodes, edges };
}

function buildTimeline(core: CoreEvalOutput, evidenceSet: Set<string>): TimelineEntry[] {
  return core.parsedDocs
    .filter((d) => d.authority !== 'noise' || evidenceSet.has(d.id))
    .map((d) => ({
      docId: d.id,
      title: d.title,
      authority: d.authority,
      temporalStatus: d.temporalStatus,
      sortDate: d.effectiveDate || d.issuedDate || d.expiryDate || '9999-99-99',
      issuedDate: d.issuedDate,
      effectiveDate: d.effectiveDate,
      expiryDate: d.expiryDate,
      supersededByIds: d.supersededByIds,
      inEvidence: evidenceSet.has(d.id),
      summary: d.roleSummary,
    }))
    .sort((a, b) => a.sortDate.localeCompare(b.sortDate) || a.docId.localeCompare(b.docId));
}

function buildContributions(core: CoreEvalOutput, evidenceSet: Set<string>): EvidenceContribution[] {
  return core.parsedDocs.map((d) => {
    const inEv = evidenceSet.has(d.id);
    if (inEv) {
      const role: EvidenceContribution['role'] =
        d.authority === 'official_correction'
          ? 'correction'
          : d.authority === 'approved_waiver'
          ? 'waiver'
          : d.authority === 'student_record'
          ? 'student_fact'
          : core.conflicts.some((c) => !c.resolved && c.docIds.includes(d.id))
          ? 'conflict'
          : 'policy';
      return {
        docId: d.id,
        role,
        necessity: 'required',
        reason: `Part of the minimal sufficient evidence set (${d.roleSummary}).`,
      };
    }
    if (d.supersededByIds.length > 0) {
      return {
        docId: d.id,
        role: 'policy',
        necessity: 'superseded',
        reason: `Superseded by ${d.supersededByIds.join(', ')}.`,
      };
    }
    if (d.isExpired) {
      return { docId: d.id, role: 'policy', necessity: 'ignored', reason: 'Expired before evaluation date.' };
    }
    if (d.isFuture) {
      return { docId: d.id, role: 'policy', necessity: 'ignored', reason: 'Future-effective after evaluation date.' };
    }
    if (d.isDraft) {
      return { docId: d.id, role: 'policy', necessity: 'ignored', reason: 'Draft policy cannot override final policy.' };
    }
    if (d.isSpoof) {
      return { docId: d.id, role: 'policy', necessity: 'ignored', reason: `Rejected (${d.waiverRejectedReason || 'unverified source'}).` };
    }
    return {
      docId: d.id,
      role: d.authority === 'student_record' ? 'student_fact' : 'policy',
      necessity: 'noise',
      reason: d.authority === 'student_record' ? 'Belongs to a different student or redundant fact.' : 'Not required for minimal proof.',
    };
  });
}

export function runInvestigation(request: ContextWarRequest): InvestigationResult {
  const start = performance.now();
  const evalDate = extractReferenceDate(request.question, request.documents, request.evaluationDate);
  const validIds = new Set(request.documents.map((d) => d.id));

  const core = evaluateCore(request.question, request.documents, evalDate);
  const { evidence, candidateCount } = selectMinimalEvidence(core, validIds);
  const evidenceSet = new Set(evidence);

  const durationMs = Math.max(0.05, Math.round((performance.now() - start) * 100) / 100);
  const reductionPercent = request.documents.length > 0
    ? Math.round(((request.documents.length - evidence.length) / request.documents.length) * 100)
    : 0;

  const contractResponse: ContextWarResponse = {
    decision: core.decision,
    evidence,
  };

  return {
    id: generateId(),
    timestamp: new Date().toISOString(),
    evaluationDate: evalDate,
    question: request.question,
    targetStudent: core.targetStudent,
    targetDrive: core.targetDrive,
    decision: core.decision,
    evidence,
    contractResponse,
    explanation: core.explanation,
    insufficiencyReason: core.insufficiencyReason,
    reasoningSteps: [
      ...core.reasoningSteps,
      `Minimized evidence from ${request.documents.length} record(s) down to [${evidence.join(', ')}] (${evidence.length}/${LIMITS.MAX_EVIDENCE_IDS} max).`,
    ],
    criteriaEvaluations: core.criteriaEvaluations,
    conflicts: core.conflicts,
    parsedDocuments: core.parsedDocs,
    graph: buildGraph(core, evidenceSet),
    timeline: buildTimeline(core, evidenceSet),
    contributions: buildContributions(core, evidenceSet),
    minimizationStats: {
      totalDocuments: request.documents.length,
      relevantCandidates: candidateCount,
      evidenceCount: evidence.length,
      reductionPercent,
      durationMs,
      method: 'exact_combinatorial_bfs',
    },
  };
}

/**
 * Exact public Context War contract function.
 * Returns strictly { decision, evidence }.
 */
export function evaluateContextWar(request: ContextWarRequest): ContextWarResponse {
  const result = runInvestigation(request);
  return {
    decision: result.decision,
    evidence: result.evidence,
  };
}
