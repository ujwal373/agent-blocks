import type { Edge } from '@xyflow/react'
import type { BlockNode } from './graph'
import type { Loaded } from './storage'
import { fromFile, toFile } from './storage'

/**
 * Share links: the whole canvas is packed into the link itself, after #share=.
 * No server is involved. The canvas JSON is compressed with the browser's built in
 * CompressionStream and written as URL safe base64, so nothing is uploaded anywhere.
 */

export const SHARE_PREFIX = '#share='
/** Above this many characters some chat apps cut links short, so we warn. */
export const LONG_LINK = 8000

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
    const out = new Blob([bytes]).stream().pipeThrough(stream)
    return new Uint8Array(await new Response(out).arrayBuffer())
}

const toB64url = (b: Uint8Array) => {
    let s = ''
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64url = (s: string) => {
    const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(b, c => c.charCodeAt(0))
}

/** Build a link that opens this exact canvas. */
export async function makeShareLink(nodes: BlockNode[], edges: Edge[], temp: number): Promise<string> {
    const { savedAt: _drop, ...file } = toFile(nodes, edges, temp) // the time is not needed in a link
    const json = new TextEncoder().encode(JSON.stringify(file))
    const packed = await pipe(json, new CompressionStream('deflate'))
    return `${location.origin}${location.pathname}${SHARE_PREFIX}${toB64url(packed)}`
}

/** Read the part after #share=. Throws an Error with a friendly message when the link is broken. */
export async function readShareLink(data: string): Promise<Loaded> {
    let raw: unknown
    try {
        const bytes = await pipe(fromB64url(decodeURIComponent(data)), new DecompressionStream('deflate'))
        raw = JSON.parse(new TextDecoder().decode(bytes))
    } catch {
        throw new Error('This share link is broken or was cut short. Ask for the link again.')
    }
    return fromFile(raw) // checks every block and wire, exactly like opening a file
}

/** Copy text to the clipboard. Returns false when the browser does not allow it. */
export async function copyText(text: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(text); return true } catch { return false }
}
