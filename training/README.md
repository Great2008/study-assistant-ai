# SAGE fine-tuning dataset

This folder contains curated training examples for future supervised fine-tuning (SFT) of SAGE.

## Important
- These files are **training candidates**, not proof that the model has already been fine-tuned.
- Every record is JSONL: one JSON object per line, with a `messages` array.
- Keep source/provenance and `review_status` metadata with every example.
- Do not train on an example until its facts, wording, curriculum status and source have been checked.
- Never use copyrighted textbooks or exam materials without permission. Prefer official open curriculum documents, original explanations and properly licensed resources.
- Keep a separate validation/test set. Do not train on evaluation questions.
- Remove duplicates, contradictory answers, unsupported claims and personally identifying student data.

## Current seed
`data/sage_seed.jsonl` is a small starter set covering Nigerian JSS curriculum distinctions and one general tutoring-style example. It is deliberately marked `needs_human_review`; it is not yet a production training corpus.

## Recommended workflow
1. Verify each fact against its cited primary source.
2. Have a subject educator review the answer.
3. Rewrite examples in clear, age-appropriate language.
4. Add varied question forms without changing the underlying facts.
5. Split by topic into train, validation and test sets before fine-tuning.
6. Run held-out evaluations for factual accuracy, omissions, hallucinations and teaching quality.
7. Fine-tune only after the dataset is large and consistent enough to justify training.

## Suggested record shape
```json
{
  "id": "unique-example-id",
  "category": "subject_or_skill",
  "level": "class_or_all",
  "source": "source title or provenance",
  "review_status": "needs_human_review",
  "messages": [
    {"role": "user", "content": "Learner question"},
    {"role": "assistant", "content": "Ideal SAGE response"}
  ]
}
```

For training, the pipeline should pass only the `messages` field to the trainer and retain the other fields for auditing and filtering.
