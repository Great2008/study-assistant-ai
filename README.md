# Study Assistant AI

A Nigeria-first learning platform for students and educators, built with React, Vite and Supabase.

## Current capabilities

- Supabase authentication and role-aware student, teacher and administrator workspaces.
- Course creation, publication and student enrolment.
- Learning materials, lessons, private document storage and course progress.
- PDF, TXT and Markdown text extraction and document indexing.
- Keyword-based retrieval of relevant document passages for study questions.
- Browser-based AI answers using an open-source model through Hugging Face Transformers.js.
- User questions and generated assistant replies are saved in Supabase chat history.

## AI inference: free and on-device

The application uses **Qwen2.5-0.5B-Instruct** from the Hugging Face ONNX Community collection through **Transformers.js**.

- Model: `onnx-community/Qwen2.5-0.5B-Instruct`
- Runtime: `@huggingface/transformers`
- Preferred execution: WebGPU with the `q4f16` model variant.
- Fallback: WebAssembly CPU execution with the `q4` model variant when WebGPU is unavailable or cannot initialize.
- Model files are downloaded directly by each learner's browser from Hugging Face and may be reused from the browser cache on later visits.
- AI text generation runs on the learner's own device. No Hugging Face Inference API token, paid inference endpoint, hosted GPU, or Vercel AI inference function is required.

### Important device and data considerations

- The first model download is large. The currently listed `q4f16` ONNX model file is approximately 483 MB; the CPU `q4` variant is larger. The exact assets may change upstream.
- Learners should preferably load the model over Wi-Fi and keep the page open until setup finishes.
- Performance and compatibility depend on browser support, device memory, CPU/GPU capability and available storage.
- WebGPU is attempted first. CPU fallback may be considerably slower and may not be practical on low-memory phones.
- If the browser cannot load the model, the app reports the issue rather than fabricating an AI response.
- Model download traffic is not inference billing. Supabase and Vercel remain subject to their own free-tier quotas and limits.

## Document retrieval

Uploaded PDF, TXT and Markdown learning resources can be extracted and indexed into document passages. When a learner asks a question, the app retrieves the best matching passages and supplies them to the model. The model is instructed to cite those passages as `[Source 1]`, `[Source 2]`, etc., and to distinguish general knowledge from information found in course materials.

Retrieval is currently lexical/keyword-based, not semantic vector search. Scanned PDFs requiring OCR are not supported by the current free indexing workflow.

## Environment variables

Configure these in the Vercel project:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`)

Only the Supabase public/publishable client key belongs in the browser. Never put a Supabase service-role key or other server secret in a `VITE_` variable.

## Development

Requirements: Node.js 22.12.0 or newer.

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

## AI model usage

1. Sign in and open or create a study session.
2. Expand **On-device AI model**.
3. Select **Load AI model** and allow the model download to finish. Wi-Fi is recommended.
4. Ask a study question. The app searches indexed learning materials and sends the retrieved passages to the browser model.
5. Questions and generated answers are saved in the user's Supabase chat history.

The first question can also trigger model loading automatically. A browser may need to download the model again if its cache is cleared or storage is evicted.

## Security and privacy notes

- The model runs in the browser; prompts and retrieved passages are processed on the learner's device for generation.
- User messages and assistant replies are stored in Supabase under the existing row-level security policies.
- Documents remain in the private Supabase Storage bucket and are retrieved through the authenticated app.
- This design avoids sending study prompts to a paid third-party inference API, but it does not make the application fully offline: initial model downloads, authentication, document access and chat persistence require internet access.

## Deployment

The GitHub `main` branch is connected to the Vercel project. Pushing changes to `main` triggers a Vercel deployment.
