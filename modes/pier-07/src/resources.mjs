// The source tree uses relative files. The single-file export supplies blob URLs.
// The same material loader, worker and operator decoder run on both paths.
export const resource=name=>globalThis.pierFiles?.[name]??new URL('../assets/'+name,import.meta.url).href;
export const workerURL=()=>globalThis.pierFiles?.worker??new URL('./debris-worker.mjs',import.meta.url);
