# SYNAPS model conversion pipeline (external)

The browser engine (WebLLM) runs MLC-format models but cannot quantize them itself. Use MLC LLM on a
computer with Python to build 3-bit, 4-bit or custom variants, then import them in the Lab.

```bash
pip install --pre -U -f https://mlc.ai/wheels mlc-llm-nightly-cpu mlc-ai-nightly-cpu
git lfs install && git clone https://huggingface.co/Qwen/Qwen3-1.7B

# 1. Quantize weights. Options: q4f16_1 (4-bit), q3f16_1 (3-bit), q0f16 (none)
mlc_llm convert_weight ./Qwen3-1.7B --quantization q3f16_1 -o ./Qwen3-1.7B-q3f16_1-MLC
mlc_llm gen_config ./Qwen3-1.7B --quantization q3f16_1 --conv-template qwen2 -o ./Qwen3-1.7B-q3f16_1-MLC

# 2. Compile the WebGPU library (needs emscripten, see MLC docs "WebLLM / compile")
mlc_llm compile ./Qwen3-1.7B-q3f16_1-MLC/mlc-chat-config.json --device webgpu -o ./Qwen3-1.7B-q3f16_1-webgpu.wasm

# 3. Upload the folder and the .wasm to a public Hugging Face repo
```

In SYNAPS → Lab → "Import a converted model", enter the model id, the repo URL
(`https://huggingface.co/<user>/Qwen3-1.7B-q3f16_1-MLC`) and the .wasm URL, then benchmark it.

2-bit: MLC has no stable 2-bit browser kernels; 2-bit and mixed-precision experiments are not yet
supported in the browser and are listed as open research items.
