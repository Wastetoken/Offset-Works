/* Offset Works local-only, same-origin binary handoff protocol v1. */
(() => {
  const NS = 'offset-works/v1', origin = location.origin;
  const embedded = window.parent !== window && origin !== 'null';
  let handlers = null, active = true;
  function send(message, transfers = []) {
    if (!embedded) return;
    parent.postMessage({ ns: NS, ...message }, origin, transfers);
  }
  function glb(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 20) throw Error('Invalid GLB: expected binary data');
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== buffer.byteLength) throw Error('Invalid GLB 2.0 header');
    return buffer;
  }
  function asBuffer(bytes) {
    return glb(bytes instanceof ArrayBuffer ? bytes : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  }
  addEventListener('message', async e => {
    if (!embedded || e.origin !== origin || e.source !== parent || e.data?.ns !== NS) return;
    const m = e.data;
    if (m.type === 'active') {
      active = !!m.active;
      handlers?.onActive?.(active);
    } else if (m.type === 'export' && handlers?.produce) {
      try {
        const result = await handlers.produce(m.command, m.options || {});
        for (const buffer of result.buffers) glb(buffer);
        send({type:'payload',id:m.id,meta:result.meta,buffers:result.buffers}, result.buffers);
      } catch (err) { send({type:'failure',id:m.id,error:err?.message || String(err)}); }
    } else if (m.type === 'import' && handlers?.consume) {
      try {
        for (const buffer of m.buffers) glb(buffer);
        const detail = await handlers.consume(m.command, m.meta, m.buffers);
        send({type:'complete',id:m.id,detail});
      } catch (err) {send({type:'failure',id:m.id,error:err?.message || String(err)});}
    }
  });
  window.OffsetBridge = Object.freeze({
    embedded, get active(){ return active; }, glb, asBuffer,
    ready(config) { handlers = config; send({type:'ready'}); }
  });
})();
