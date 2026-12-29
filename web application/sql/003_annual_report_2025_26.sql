-- Verified excerpts from uploaded official PDF:
-- Ministry of Finance, Government of India — Annual Report 2025-2026
-- Storage URL: https://kdhdoeexobdumakcofxv.supabase.co/storage/v1/object/public/jana-vaani-documents/FINAL%20ANNUAL%20REPORT%20ENGLISH%20with%20cover%20(2).pdf

INSERT INTO sources (id, department, title, issuer, url, is_demo, checked_on, raw_file_url)
VALUES
  (
    'src-mof-annual-report-2025-26',
    'panchayat_raj',
    'Ministry of Finance Annual Report 2025-2026',
    'Ministry of Finance, Government of India',
    'https://kdhdoeexobdumakcofxv.supabase.co/storage/v1/object/public/jana-vaani-documents/FINAL%20ANNUAL%20REPORT%20ENGLISH%20with%20cover%20(2).pdf',
    FALSE,
    '2026-12-29',
    'https://kdhdoeexobdumakcofxv.supabase.co/storage/v1/object/public/jana-vaani-documents/FINAL%20ANNUAL%20REPORT%20ENGLISH%20with%20cover%20(2).pdf'
  )
ON CONFLICT (id) DO UPDATE SET
  department = EXCLUDED.department,
  title = EXCLUDED.title,
  issuer = EXCLUDED.issuer,
  url = EXCLUDED.url,
  is_demo = FALSE,
  checked_on = EXCLUDED.checked_on,
  raw_file_url = EXCLUDED.raw_file_url;

INSERT INTO documents (id, source_id, doc_type, title_te, title_en, body_text, published_on, created_at)
VALUES
  (
    'doc-mof-rlb-grants-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'గ్రామీణ, పట్టణ స్థానిక సంస్థల గ్రాంట్లు (15వ ఆర్థిక సంఘం, 2025-26)',
    'Fifteenth Finance Commission (XV-FC) Grants to Rural & Urban Local Bodies (2025-26, Section 2.6.2)',
    'Department of Expenditure, Public Finance-States Division (Section 2.6.2). Under accepted Fifteenth Finance Commission (XV-FC) recommendations for 2025-26 (upto 31.12.2025), total allocation is Rs. 1,45,826.66 crore and Rs. 77,797.02 crore has been released to State Governments. Grant in aid for Rural Local Bodies Grants: allocation Rs. 48,573.00 crore, released Rs. 16,788.3 crore. Urban Local Bodies Grants: allocation Rs. 26,158.00 crore, released Rs. 8,870.9 crore. Health Sector Grant: allocation Rs. 15,271.66 crore, released Rs. 12,968.36 crore. State Disaster Response Fund: allocation Rs. 21,575.20 crore, released Rs. 18,276.4 crore. Post Devolution Revenue Deficit Grant: allocation Rs. 13,705.00 crore, released Rs. 10,278.75 crore.',
    '2025-12-31',
    NOW()
  ),
  (
    'doc-mof-ap-sasci-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'ఆంధ్రప్రదేశ్ మూలధన పెట్టుబడి సహాయం (SASCI, 2020-21 నుండి 2025-26)',
    'Andhra Pradesh Capital Investment Assistance (SASCI, 2020-21 to 2025-26, Annexure-II)',
    'Scheme for Special Assistance to States for Capital Expenditure/Investment (SASCI), Annexure-II (in Rs. crore). Amount released to Andhra Pradesh: 2020-21: Rs. 688.00 crore; 2021-22: Rs. 501.79 crore; 2022-23: Rs. 6,105.56 crore; 2023-24: Rs. 4,090.81 crore; 2024-25: Rs. 7,901.56 crore; 2025-26 (till 17.11.2025): Rs. 3,492.40 crore. Total released to all State Governments/UTs under SASCI from 2020-21 to 2025-26 (till 17.11.2025): Rs. 4,21,152.34 crore.',
    '2025-11-17',
    NOW()
  ),
  (
    'doc-mof-ap-rrb-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'ఆంధ్రప్రదేశ్ గ్రామీణ వికాస్ బ్యాంక్ (APGVB) విభజన (విభాగం 4.3.4.4)',
    'Bifurcation of Andhra Pradesh Grameena Vikas Bank (APGVB, DFS Section 4.3.4.4)',
    'Andhra Pradesh Grameena Vikas Bank (APGVB) operated across 21 districts in Telangana and 7 districts in Andhra Pradesh. During FY 2024-25, DFS, GoI approved a scheme for bifurcation of assets and liabilities between the two states, effective from 01 January 2025. Branches in Telangana were merged with Telangana Grameena Bank, while bifurcated APGVB continued operations in the 7 districts of Andhra Pradesh. Andhra Pradesh Grameena Bank is listed among 28 Regional Rural Banks.',
    '2025-01-01',
    NOW()
  ),
  (
    'doc-mof-gp-insurance-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'గ్రామ పంచాయతీలలో గ్రామీణ బీమా కవరేజీ (DFS)',
    'Gram Panchayat Rural Sector Insurance Coverage (DFS)',
    'Under Rural Sector Obligations, all general insurers (excluding stand-alone health insurers, AIC, and ECGC) must collectively cover minimum 10 per cent of dwellings, shops, and vehicles under fire and motor insurance in minimum 25,000 Gram Panchayats. Reported achievement: general insurers collectively insured 1,61,525 dwellings & shops and 11,82,073 vehicles for allocated Gram Panchayats.',
    '2025-03-31',
    NOW()
  ),
  (
    'doc-mof-mif-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'సూక్ష్మ నీటిపారుదల నిధి (MIF) — రైతుల కోసం (విభాగం 7.5)',
    'Micro Irrigation Fund (MIF) in NABARD (DFS Section 7.5)',
    'Micro Irrigation Fund (MIF) with a corpus of Rs. 5,000 crore has been operationalized in NABARD from 2019-20. Continuation and augmentation by an additional Rs. 5,000 crore for the 15th Finance Commission period was approved by the Union Cabinet on 03 October 2024. As on 31 October 2025, cumulative sanction stood at Rs. 4,854 crore and cumulative release stood at Rs. 4,074 crore, expanding micro irrigation to 24 lakh ha involving 16 lakh farmers.',
    '2025-10-31',
    NOW()
  ),
  (
    'doc-mof-mudra-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'ప్రధానమంత్రి ముద్రా యోజన (PMMY) సాధనలు',
    'Pradhan Mantri Mudra Yojana (PMMY) Achievements',
    'As on 10.01.2025 under Pradhan Mantri Mudra Yojana (PMMY), more than 55.85 crore loans amounting to Rs. 37.57 lakh crore have been sanctioned since launch. Approximately 21% of loans went to New Entrepreneurs, 68% to Women Entrepreneurs, and 50% to SC/ST/OBC borrowers. Category breakup (number of loans / amount sanctioned): Shishu 76% / 33%; Kishor 22% / 42%; Tarun 2% / 25%.',
    '2025-01-10',
    NOW()
  ),
  (
    'doc-mof-gdp-2025-26',
    'src-mof-annual-report-2025-26',
    'document',
    'భారత ఆర్థిక వృద్ధి అంచనాలు (2025-26)',
    'India Economic Growth Estimates (FY 2025-26, Introduction)',
    'As per the first advance estimates by the National Statistical Office (NSO), Ministry of Statistics & Programme Implementation, India real GDP growth for 2025-26 is estimated at 7.4 per cent, real GVA growth at 7.3 per cent, and nominal GDP growth at 8.0 per cent. Sector growth estimates: Manufacturing and Construction (Secondary Sector) 7.0 per cent; Agriculture & Allied Sector 3.1 per cent; Electricity, Gas, Water Supply & Other Utility Services 2.1 per cent; Private Final Consumption Expenditure (PFCE) 7.0 per cent; Gross Fixed Capital Formation (GFCF) 7.8 per cent.',
    '2026-01-01',
    NOW()
  )
ON CONFLICT (id) DO UPDATE SET
  source_id = EXCLUDED.source_id,
  doc_type = EXCLUDED.doc_type,
  title_te = EXCLUDED.title_te,
  title_en = EXCLUDED.title_en,
  body_text = EXCLUDED.body_text,
  published_on = EXCLUDED.published_on;

INSERT INTO chunks (id, doc_id, chunk_index, text)
VALUES
  (
    'doc-mof-rlb-grants-2025-26-0',
    'doc-mof-rlb-grants-2025-26',
    0,
    'Fifteenth Finance Commission XV-FC Rural Local Bodies Grants 2025-26 allocation Rs. 48,573.00 crore released Rs. 16,788.3 crore upto 31.12.2025. Urban Local Bodies Grants allocation Rs. 26,158.00 crore released Rs. 8,870.9 crore. Health Sector Grant allocation Rs. 15,271.66 crore released Rs. 12,968.36 crore. Grand total allocation Rs. 1,45,826.66 crore released Rs. 77,797.02 crore.'
  ),
  (
    'doc-mof-ap-sasci-2025-26-0',
    'doc-mof-ap-sasci-2025-26',
    0,
    'Andhra Pradesh SASCI Special Assistance to States for Capital Expenditure Investment releases in Rs crore: 2020-21 688.00, 2021-22 501.79, 2022-23 6,105.56, 2023-24 4,090.81, 2024-25 7,901.56, 2025-26 till 17.11.2025 3,492.40. Total all States Rs 4,21,152.34 crore.'
  ),
  (
    'doc-mof-ap-rrb-2025-26-0',
    'doc-mof-ap-rrb-2025-26',
    0,
    'Bifurcation of Andhra Pradesh Grameena Vikas Bank APGVB effective 01 January 2025. 21 districts Telangana merged with Telangana Grameena Bank; 7 districts Andhra Pradesh continued.'
  ),
  (
    'doc-mof-gp-insurance-2025-26-0',
    'doc-mof-gp-insurance-2025-26',
    0,
    'Gram Panchayat rural sector insurance minimum 10 per cent dwellings shops vehicles in minimum 25,000 Gram Panchayats. Insured 1,61,525 dwellings shops and 11,82,073 vehicles.'
  ),
  (
    'doc-mof-mif-2025-26-0',
    'doc-mof-mif-2025-26',
    0,
    'Micro Irrigation Fund MIF NABARD Rs. 5,000 crore corpus plus additional Rs. 5,000 crore approved 03 October 2024. Sanction Rs. 4,854 crore release Rs. 4,074 crore covering 24 lakh ha and 16 lakh farmers.'
  ),
  (
    'doc-mof-mudra-2025-26-0',
    'doc-mof-mudra-2025-26',
    0,
    'Pradhan Mantri Mudra Yojana PMMY as on 10.01.2025: 55.85 crore loans Rs. 37.57 lakh crore sanctioned. 21% New Entrepreneurs, 68% Women Entrepreneurs, 50% SC/ST/OBC. Shishu 76% 33%, Kishor 22% 42%, Tarun 2% 25%.'
  ),
  (
    'doc-mof-gdp-2025-26-0',
    'doc-mof-gdp-2025-26',
    0,
    'India real GDP growth 2025-26 estimated at 7.4 per cent, real GVA growth 7.3 per cent, nominal GDP growth 8.0 per cent. Agriculture and Allied 3.1 per cent, Secondary Sector 7.0 per cent, PFCE 7.0 per cent, GFCF 7.8 per cent.'
  )
ON CONFLICT (id) DO UPDATE SET
  text = EXCLUDED.text;

INSERT INTO ingest_runs (source_id, started_at, finished_at, status, records_upserted, error_msg)
VALUES (
  'src-mof-annual-report-2025-26',
  NOW(),
  NOW(),
  'success',
  7,
  NULL
);
