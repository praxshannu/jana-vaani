-- Seed sources
INSERT INTO sources (id, department, title, issuer, url, is_demo, checked_on)
VALUES
  (
    'src-demo-road',
    'panchayat_raj',
    'DEMO RECORD, replace with the e-GramSwaraj report',
    'Team NDG (sample)',
    'https://egramswaraj.gov.in/',
    TRUE,
    '2026-12-29'
  ),
  (
    'src-rti-act',
    'rti',
    'Right to Information Act, 2005',
    'Government of India (RTI Act)',
    'https://www.iitg.ac.in/rti/links/rti-act.pdf',
    FALSE,
    '2026-12-29'
  ),
  (
    'src-ap-rti-rules',
    'rti',
    'Andhra Pradesh RTI Rules (G.O.Ms.No.454, Rule 3)',
    'Government of Andhra Pradesh',
    'https://tslsa.telangana.gov.in/rti_rules.pdf',
    FALSE,
    '2026-12-29'
  )
ON CONFLICT (id) DO UPDATE SET
  department = EXCLUDED.department,
  title = EXCLUDED.title,
  issuer = EXCLUDED.issuer,
  url = EXCLUDED.url,
  is_demo = EXCLUDED.is_demo,
  checked_on = EXCLUDED.checked_on;

-- Seed work record (Section 3)
INSERT INTO works (id, source_id, title_te, title_en, place, year, agency, status, planned_inr, spent_inr, updated_at)
VALUES
  (
    'work-road-1',
    'src-demo-road',
    'DEMO గ్రామ పంచాయతీ రోడ్డు పని',
    'DEMO Gram Panchayat village road work',
    'DEMO Gram Panchayat',
    '2025-26',
    'gramPanchayat',
    'inProgress',
    500000,
    320000,
    '2026-12-29T12:00:00Z'
  )
ON CONFLICT (id) DO UPDATE SET
  source_id = EXCLUDED.source_id,
  title_te = EXCLUDED.title_te,
  title_en = EXCLUDED.title_en,
  place = EXCLUDED.place,
  year = EXCLUDED.year,
  agency = EXCLUDED.agency,
  status = EXCLUDED.status,
  planned_inr = EXCLUDED.planned_inr,
  spent_inr = EXCLUDED.spent_inr,
  updated_at = EXCLUDED.updated_at;

-- Seed RTI documents (Section 3)
INSERT INTO documents (id, source_id, doc_type, title_te, title_en, body_text, published_on, created_at)
VALUES
  (
    'doc-rti-request',
    'src-rti-act',
    'document',
    'సమాచార హక్కు దరఖాస్తు విధానం (సెక్షన్ 6)',
    'How to file an RTI request (Section 6)',
    'A person who wants information asks in writing or electronically, in English, Hindi or the official language of the area, to the Public Information Officer. No reason is needed. (Section 6)',
    '2026-12-29',
    '2026-12-29T12:00:00Z'
  ),
  (
    'doc-rti-time',
    'src-rti-act',
    'document',
    'సమాచార హక్కు గడువు మరియు అప్పీల్ (సెక్షన్లు 7, 19)',
    'RTI reply deadline and first appeal (Sections 7 and 19)',
    'The officer must reply within 30 days. A first appeal can be made within 30 days to a senior officer. (Sections 7 and 19)',
    '2026-12-29',
    '2026-12-29T12:00:00Z'
  ),
  (
    'doc-rti-fee',
    'src-ap-rti-rules',
    'document',
    'ఆంధ్రప్రదేశ్ సమాచార హక్కు రుసుము (G.O.Ms.No.454, Rule 3)',
    'Andhra Pradesh RTI fee (G.O.Ms.No.454, Rule 3)',
    'Andhra Pradesh RTI fee: village level none; mandal level Rs 5; other public authorities Rs 10. (G.O.Ms.No.454, Rule 3)',
    '2026-12-29',
    '2026-12-29T12:00:00Z'
  )
ON CONFLICT (id) DO UPDATE SET
  source_id = EXCLUDED.source_id,
  doc_type = EXCLUDED.doc_type,
  title_te = EXCLUDED.title_te,
  title_en = EXCLUDED.title_en,
  body_text = EXCLUDED.body_text,
  published_on = EXCLUDED.published_on;

-- Seed chunks for Full-Text Search
INSERT INTO chunks (id, doc_id, chunk_index, text)
VALUES
  (
    'doc-rti-request-0',
    'doc-rti-request',
    0,
    'How to file an RTI request (Section 6). A person who wants information asks in writing or electronically, in English, Hindi or the official language of the area, to the Public Information Officer. No reason is needed. (Section 6)'
  ),
  (
    'doc-rti-time-0',
    'doc-rti-time',
    0,
    'RTI reply deadline and first appeal (Sections 7 and 19). The officer must reply within 30 days. A first appeal can be made within 30 days to a senior officer. (Sections 7 and 19)'
  ),
  (
    'doc-rti-fee-0',
    'doc-rti-fee',
    0,
    'Andhra Pradesh RTI fee (G.O.Ms.No.454, Rule 3). Andhra Pradesh RTI fee: village level none; mandal level Rs 5; other public authorities Rs 10. (G.O.Ms.No.454, Rule 3)'
  )
ON CONFLICT (id) DO UPDATE SET
  text = EXCLUDED.text;
