# Study Assistant AI

A Nigeria-first learning platform for students and educators, built with React, Vite and Supabase.

## Current capabilities

- Supabase authentication and role-aware student, teacher and administrator workspaces.
- Course creation, publication and student enrolment.
- Learning materials, lessons, private document storage and course progress.
- PDF, TXT and Markdown text extraction and document indexing.
- Keyword-based retrieval of relevant document passages for study questions.
- Self-hosted Qwen2.5-0.5B-Instruct inference through llama.cpp (deployment setup in progress).
- Authenticated server-side proxy between the browser and the model host.
- User questions and generated assistant replies are saved in Supabase chat history.

## AI architecture

The production app is designed to call a self-hosted inference service rather than a paid AI API.

- Model: Qwen2.5-0.5B-Instruct, Q4_K_M GGUF quantization.
- Runtime: llama.cpp server.
- Hosting target: Hugging Face Docker Space on CPU Basic for a free-first trial.
- API: OpenAI-compatible `/v1/chat/completions`.
- The model host is accessed through Vercel serverless routes. The browser never receives the model-host API key.
- Vercel verifies the signed-in user's Supabase access token before forwarding a prompt.
- The proxy limits question length, source passage size and short-term request volume.

### Inference Space source

The standalone Docker Space files and a manual GitHub Actions sync workflow are maintained on the `inference-space` branch:

https://github.com/Great2008/study-assistant-ai/tree/inference-space

The branch is separate from `main`. To publish it, add GitHub Actions secrets `HF_TOKEN` (a Hugging Face write token) and `HF_SPACE_REPO` (your `username/space-name`), then run **Sync self-hosted inference Space** from the Actions tab. The official Hugging Face sync action creates or updates the Docker Space.

### Required Hugging Face Space secret

Set `INFERENCE_API_KEY` under Space Settings → Variables and secrets → Secrets. Use a long random secret. Never commit it to GitHub or expose it in browser code.

### Required Vercel environment variables

Add these to the `study-assistant-ai` Vercel project for Production (and Preview if desired):

- `INFERENCE_API_URL` — the Hugging Face Space URL, e.g. `https://YOUR-SPACE-NAME.hf.space` (no trailing slash).
- `INFERENCE_API_KEY` — the exact same secret configured in the Space.
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`).

After adding or changing environment variables, redeploy the Vercel project.

Only the Supabase public/publishable client key belongs in the browser. Never put a Supabase service-role key or model-host API key in a `VITE_` variable.

## Free-hosting limitations

- Free CPU inference is not equivalent to a dedicated GPU. Response speed and simultaneous-user capacity will be limited.
- Free Spaces may sleep, restart or be unavailable temporarily. The first request after sleep can take longer while the container starts and the model loads.
- The GGUF model is downloaded at container startup. Because free Space disk is not persistent, a restart may require another download (about 491 MB).
- An uptime monitor can check the public `/health` endpoint, but it cannot guarantee always-on hosting or override provider limits. Respect the hosting provider's usage policies.
- If the free host is unavailable, the app reports the problem rather than inventing an AI answer.

## Document retrieval

Uploaded PDF, TXT and Markdown learning resources can be extracted and indexed into document passages. When a learner asks a question, the app retrieves the best matching passages and supplies them to the model. The model is instructed to cite those passages as `[Source 1]`, `[Source 2]`, etc., and to distinguish general knowledge from information found in course materials.

Retrieval is currently lexical/keyword-based, not semantic vector search. Scanned PDFs requiring OCR are not supported by the current free indexing workflow.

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

## Security and privacy notes

- Users must be signed in before the Vercel AI proxy accepts a prompt.
- The model-host API key is stored only as a server-side Vercel environment variable.
- Study prompts and retrieved passages are sent to the configured inference host for generation.
- User messages and assistant replies are stored in Supabase under row-level security policies.
- Documents remain in the private Supabase Storage bucket and are retrieved through the authenticated app.

## Deployment

The GitHub `main` branch is connected to the Vercel project. Pushing changes to `main` triggers a Vercel deployment. The Hugging Face Space is deployed separately from the `inference-space` branch contents.
