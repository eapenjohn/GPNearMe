/** Thrown when a live service can't be reached at all (offline, blocked, CORS). */
export class NetworkError extends Error {
  constructor() {
    super('Live data could not be reached')
    this.name = 'NetworkError'
  }
}

/** fetch() that turns a connection failure into a NetworkError. */
export async function get(url: string, opts?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, opts)
  } catch {
    throw new NetworkError()
  }
}
