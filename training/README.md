# SAGE fine-tuning data

This directory stores candidate supervised fine-tuning (SFT) examples.

## Files
- `data/sage_seed.jsonl`: initial behaviour and JSS seed examples.
- `data/nigerian_curriculum_foundations.jsonl`: expanded school-stage subject-catalogue examples for Primary, JSS and SSS, plus scope and uncertainty-handling examples.

## Data contract
Each line is one JSON object containing:
- `id`: stable unique example identifier
- `category`: topic or capability
- `level`: school stage or applicable scope
- `source`: source/provenance
- `review_status`: review gate
- `messages`: user/assistant conversation for SFT

The training pipeline must filter to approved records and pass only `messages` to the trainer. Preserve metadata for auditability.

## Review gate
All current examples are marked `needs_human_review`. They are drafts, not a validated training set. Verify against primary source documents and obtain educator review before changing status to `approved`.

## Scope and safety
The NERDC subject-offerings announcement is a subject catalogue, not a detailed syllabus. Do not invent class-by-class topics, weekly schemes, learning objectives, exam combinations or tertiary programmes from it. The revised curriculum implementation begins at Primary 1, Primary 4, JSS 1 and SS 1; schools may be at different transition stages.

Do not include copyrighted textbook passages, leaked examination questions, private student data, or unsupported answer keys. Prefer official open sources, original explanations, properly licensed resources and educator-reviewed examples.

## Recommended pipeline
1. Source and record the issuing body, document title, publication/version date and URL.
2. Extract only claims supported by the source.
3. Create varied question-answer examples without changing the facts.
4. Review factual accuracy, completeness, age suitability and copyright status.
5. Deduplicate and check contradictions.
6. Split by topic into train, validation and held-out test sets before fine-tuning.
7. Evaluate omissions, hallucinations, factual accuracy and tutoring quality.
8. Fine-tune only when there is enough approved data to justify training.

Never treat adding files to this repository as model training. Fine-tuning requires a separate training run and a model artifact that is then deployed.


## Detailed topic references added

`data/primary1_topic_references_legacy.jsonl` contains 14 sourced Q&A candidates for Primary 1 Mathematics, English Studies and Basic Science and Technology.

**Critical version warning:** these detailed subject PDFs are the older NERDC revised 9-Year Basic Education Curriculum (2012 edition). NERDC now lists separate class-level documents for its newer revised Basic Education Curriculum. The old PDFs must therefore remain labelled `legacy_reference_only` and `needs_human_review` until an educator compares them with the applicable current class-level curriculum. Do not promote these records into the approved fine-tuning set merely because the source is NERDC.

Current NERDC class-level curriculum landing page:
https://nerdc.gov.ng/content_manager/new_curriculum_home.html

Older source documents used for this reference set:
- Mathematics Primary 1–3: https://www.nerdc.gov.ng/content_manager/primary/pri1-3_maths_intro.pdf
- English Studies Primary 1–3: https://www.nerdc.gov.ng/content_manager/primary/pri1-3_english_studies_intro.pdf
- Basic Science and Technology Primary 1–3: https://www.nerdc.gov.ng/content_manager/primary/pri1-3_basic_science_intro.pdf
- Basic Science and Technology Primary 1 detailed content: https://nerdc.gov.ng/content_manager/primary/pri1-3_basic_science_technology.pdf

NERDC's current landing page links to separate class-level documents (Primary 1 through JSS 3). The current links are hosted on its LMIS portal; until their contents can be retrieved and reviewed, do not assume the older topic sequence is current.


## JAMB UTME: Use of English

- `data/jamb_use_of_english_original_practice.jsonl` contains 20 original practice-question candidates across comprehension, lexis and structure, and oral forms.
- These are **not authentic JAMB past questions** and must never be labelled with an exam year or represented as questions previously administered by JAMB.
- Each record carries the official JAMB IBASS Use of English syllabus as its syllabus source, original-question provenance, an answer explanation and `needs_human_review` status.
- The official syllabus groups content into Comprehension, Lexis and Structure, and Oral Forms. Its examination structure allocates 25 questions to comprehension/summary (5 comprehension, 10 cloze, 10 reading text), 25 to lexis and structure, and 10 to oral forms.
- The 2026 UTME officials' manual confirms that Use of English is compulsory and has 60 multiple-choice questions; each question has four options (A-D). See https://jamb.gov.ng/PDFs/2026/2026%20TRAINING%20MANUAL%20%20final.pdf.
- Official syllabus: https://ibass.jamb.gov.ng/static/media/Use%20of%20English.d103d53b91e0ef776e71.pdf

### Past-question policy

Only add an item to an authentic past-question collection when its wording, answer and examination year can be verified against a reliable source or a lawfully supplied paper. Keep source details and rights/provenance metadata. Do not scrape or reproduce copyrighted compilations without permission. Where an official answer key is unavailable, mark the answer as unverified and send it for educator review. Original questions should remain in a separate practice collection.


### Uploaded past-question source: initial extraction audit

- Source PDF: `data/Use-of-English-JAMB-Past-Questions-And-Answers.pdf` (694 pages; PDF metadata identifies MySchoolGist).
- GitHub Actions extraction completed successfully and produced text plus PDF metadata as a temporary artifact.
- Initial year-heading audit detected 31 years in 1988–2020. The headings for **1996 and 2000** were not found.
- The extraction also includes material outside the requested range. The initial source inventory is in `data/jamb_use_of_english_source_inventory.json`.
- Year and question-block counts are provisional extraction diagnostics, not verified exam totals. OCR/layout errors, wrapped choices and repeated numbering require manual review.
- Candidate question blocks are being segmented privately for review; do not commit the full extracted text or copyrighted question wording to this public repository.
- Every candidate must be checked for exact year, question boundary, all four options, correct answer, source page and syllabus topic before it can enter an approved dataset.
- Keep authentic past questions separate from original JAMB-style practice questions. No fine-tuning should use unverified candidate records.


### Structural repair pass 1 — 25 December 2026

A revised parser was run against the extracted source text. It recovers OCR-prefixed question numbers missed by the first pass and separates passage blocks from question blocks.

- Revised segmentation produced **2,815 candidate question records** and **110 passage blocks** across the 31 detected year sections. This is a segmentation count, not a verified number of unique authentic questions.
- The earlier count of 2,566 was superseded by this parser pass; neither count should be treated as an official exam total.
- The 1988 batch has been structurally repaired into 100 consecutively numbered question records and 5 separately stored passages. 91 records have all A–D option labels detected; 9 remain flagged for visual verification.
- The 1999 section has repeated question numbers and likely overlapping or multiple paper sections; it remains quarantined for page-by-page review.
- The 2017 section has only 51 detected question starts and a repeated number; it also remains quarantined.
- Many other years still have missing option labels or numbering anomalies. The year-by-year diagnostic report is maintained outside this public repository.
- No answer keys have been verified, no question has been approved, and no fine-tuning has been performed from this corpus.

Do not commit the third-party compilation's extracted question wording to this public repository without confirmed redistribution rights. Structural repair does not establish authenticity, answer correctness, or permission to redistribute.


### Consolidated JAMB Use of English draft bank

- `data/jamb_use_of_english_question_bank.jsonl` consolidates the 20 starter candidates and 9 non-duplicate pilot candidates into one consistent schema: four separate A-D options, one `correct_option`, explanation, section/topic tags, source metadata, provenance and review status.
- `data/jamb_use_of_english_passages.jsonl` stores the two original library passages separately. Questions link to passages by `passage_id`, avoiding repeated passage text in each question record.
- The consolidation excludes three pilot records that substantially duplicate existing concord, consonant-discrimination and photograph-stress items. They remain in the original pilot file as an audit trail, but are not counted in the consolidated bank.
- Consolidated draft count: 29 questions (9 comprehension/summary, 12 lexis/structure, 8 oral forms) and 2 passages. Counts are internal draft-bank counts, not JAMB section weightings.
- All records remain `needs_human_review`; the difficulty field for the starter items is `needs_calibration`. Structural validation does not establish correctness, syllabus coverage or readiness for student use.
- Do not use these draft records in production CBT or fine-tuning until an educator reviews the question, options, key, explanation, topic mapping and current syllabus version.


### JAMB Use of English expansion — batch 02

- Added 29 original candidates, bringing the consolidated bank to 58 questions across 3 original passages.
- Current draft distribution: 15 Comprehension and Summary, 29 Lexis and Structure, 14 Oral Forms. This is a production-bank distribution, not an official JAMB weighting.
- The new comprehension set uses a separately stored water-conservation passage. New items cover inference, main idea, vocabulary, writer's purpose, grammar, idioms, punctuation, spelling, vowel/consonant discrimination, rhymes and stress.
- One ambiguous consonant-voicing draft was deliberately excluded rather than published into the consolidated bank.
- Automated structural checks passed: unique IDs, A-D options, valid answer letters, valid passage references, and review status.
- All 58 remain `needs_human_review`; no question is approved for student use or model training yet. Subject experts should review correctness, ambiguity, dialect/pronunciation assumptions and current syllabus alignment.
