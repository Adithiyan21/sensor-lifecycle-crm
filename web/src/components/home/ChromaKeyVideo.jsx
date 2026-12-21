import { useEffect, useRef } from 'react'

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  uniform float u_videoAspect;
  uniform float u_canvasAspect;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    vec2 position = a_position;
    if (u_videoAspect > u_canvasAspect) {
      position.y *= u_canvasAspect / u_videoAspect;
    } else {
      position.x *= u_videoAspect / u_canvasAspect;
    }
    gl_Position = vec4(position, 0.0, 1.0);
  }
`

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform sampler2D u_video;
  void main() {
    vec4 pixel = texture2D(u_video, v_uv);
    float greenDominance = pixel.g - max(pixel.r, pixel.b);
    float alpha = 1.0 - smoothstep(0.12, 0.32, greenDominance);
    float spill = clamp((greenDominance - 0.02) * 2.0, 0.0, 1.0);
    pixel.g = mix(pixel.g, max(pixel.r, pixel.b), spill * 0.7);

    gl_FragColor = vec4(pixel.rgb * alpha, alpha);
  }
`

function compileShader(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

export default function ChromaKeyVideo({ src, onPlay }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const gl = canvas?.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true })
    if (!video || !canvas || !gl) return undefined

    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    if (!vertex || !fragment) return undefined

    const program = gl.createProgram()
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return undefined

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.useProgram(program)
    const position = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.uniform1i(gl.getUniformLocation(program, 'u_video'), 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.clearColor(0, 0, 0, 0)

    let frame = 0
    let disposed = false
    let videoReady = false
    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      const width = Math.max(1, Math.round(bounds.width * ratio))
      const height = Math.max(1, Math.round(bounds.height * ratio))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
        gl.viewport(0, 0, canvas.width, canvas.height)
      }
    }
    const draw = () => {
      if (disposed) return
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (videoReady && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        gl.uniform1f(gl.getUniformLocation(program, 'u_videoAspect'), video.videoWidth / video.videoHeight)
        gl.uniform1f(gl.getUniformLocation(program, 'u_canvasAspect'), canvas.width / canvas.height)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      frame = video.requestVideoFrameCallback
        ? video.requestVideoFrameCallback(draw)
        : window.requestAnimationFrame(draw)
    }
    const onReady = () => { videoReady = true }
    video.addEventListener('loadeddata', onReady)
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    video.play().catch(() => {})
    frame = video.requestVideoFrameCallback
      ? video.requestVideoFrameCallback(draw)
      : window.requestAnimationFrame(draw)

    return () => {
      disposed = true
      if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frame)
      else window.cancelAnimationFrame(frame)
      observer.disconnect()
      video.removeEventListener('loadeddata', onReady)
      gl.deleteTexture(texture)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
    }
  }, [src])

  return (
    <>
      <video
        ref={videoRef}
        src={src}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        aria-hidden="true"
        onPlaying={onPlay}
        className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0"
      />
      <canvas ref={canvasRef} className="hero-car-canvas h-full w-full" aria-hidden="true" />
    </>
  )
}
