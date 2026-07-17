class PCMRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(4096);
    this.offset = 0;

    this.port.onmessage = (event) => {
      if (event.data === 'flush') {
        this.sendBuffer();
        this.port.postMessage({ type: 'flushed' });
      }
    };
  }

  sendBuffer() {
    if (this.offset === 0) return;
    const chunk = this.buffer.slice(0, this.offset);
    this.port.postMessage(chunk, [chunk.buffer]);
    this.buffer = new Float32Array(4096);
    this.offset = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;

    let sourceOffset = 0;
    while (sourceOffset < channel.length) {
      const available = this.buffer.length - this.offset;
      const copyLength = Math.min(available, channel.length - sourceOffset);
      this.buffer.set(channel.subarray(sourceOffset, sourceOffset + copyLength), this.offset);
      this.offset += copyLength;
      sourceOffset += copyLength;
      if (this.offset === this.buffer.length) this.sendBuffer();
    }

    return true;
  }
}

registerProcessor('pcm-recorder', PCMRecorderProcessor);
