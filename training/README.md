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
