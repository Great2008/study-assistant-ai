let generatorPromise = null
let activeBackend = null

const MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct'

async function createGenerator(onProgress) {
  const { env, pipeline } = await import('@huggingface/transformers')

  env.allowRemoteModels = true
  env.allowLocalModels = false
  env.useBrowserCache = true
  env.backends.onnx.wasm.numThreads = 1

  const progress_callback = (event) => {
    if (typeof onProgress === 'function') onProgress(event)
  }

  if (typeof navigator !== 'undefined' && navigator.gpu) {
    try {
      const generator = await pipeline('text-generation', MODEL_ID, {
        device: 'webgpu',
        dtype: 'q4f16',
        progress_callback,
      })
      activeBackend = 'WebGPU'
      return generator
    } catch (webgpuError) {
      // A browser may expose WebGPU but still lack enough compatible GPU memory.
      if (typeof onProgress === 'function') {
        onProgress({ status: 'fallback', message: 'GPU acceleration is unavailable on this device. Trying CPU mode; it may be slower.' })
      }
    }
  }

  const generator = await pipeline('text-generation', MODEL_ID, {
    device: 'wasm',
    dtype: 'q4',
    progress_callback,
  })
  activeBackend = 'CPU (WASM)'
  return generator
}

export async function loadBrowserModel(onProgress) {
  if (!generatorPromise) {
    generatorPromise = createGenerator(onProgress).catch((error) => {
      generatorPromise = null
      activeBackend = null
      throw error
    })
  }
  const generator = await generatorPromise
  return { generator, backend: activeBackend, model: MODEL_ID }
}

export async function generateBrowserAnswer({ question, sources = [], onProgress }) {
  const { generator, backend } = await loadBrowserModel(onProgress)
  const sourceText = sources.map((source, index) =>
    '[Source ' + (index + 1) + ': ' + source.title + ', passage ' + (source.chunk_index + 1) + ']\\n' + source.content
  ).join('\\n\\n')

  const messages = [
    {
      role: 'system',
      content: 'You are Study Assistant AI, a careful and encouraging tutor. Explain concepts clearly and at the learner’s level. Use supplied study-document passages as the primary source when relevant. Cite supporting passages exactly as [Source 1], [Source 2], etc. Never invent citations or claim a document says something absent from the passages. If the passages do not contain the answer, say so clearly, then optionally give general knowledge and label it as general knowledge. If no passages are supplied, answer from general knowledge and say that no course source was retrieved. Be accurate, structured, concise, and educational.\\n\\nRETRIEVED STUDY MATERIALS:\\n' + (sourceText || 'No matching passages were retrieved.'),
    },
    { role: 'user', content: question },
  ]

  const output = await generator(messages, {
    max_new_tokens: 480,
    temperature: 0.35,
    do_sample: true,
  })

  const generated = output?.[0]?.generated_text
  const answer = Array.isArray(generated)
    ? generated[generated.length - 1]?.content
    : generated
  if (typeof answer !== 'string' || !answer.trim()) {
    throw new Error('The on-device model returned an empty answer. Please try again.')
  }

  return { answer: answer.trim(), backend }
}
