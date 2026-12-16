import { BounceLoader } from '../common/BounceLoader.jsx';
import { useEffect, useRef, useState } from 'react'

const cropSize = 384
const initialView = { zoom: 1, x: 0, y: 0 }

function clampOffset(value, limit) {
  return Math.min(limit, Math.max(-limit, value))
}

export function AvatarCropEditor({ source, busy, onBusy, onApply, onCancel }) {
  const [dimensions, setDimensions] = useState(null)
  const [view, setView] = useState(initialView)
  const [error, setError] = useState('')
  const imageRef = useRef(null)
  const stageRef = useRef(null)
  const drag = useRef(null)

  useEffect(() => { stageRef.current?.focus({ preventScroll: true }) }, [])

  const baseScale = dimensions ? 1 / Math.min(dimensions.width, dimensions.height) : 0
  const width = (dimensions?.width ?? 0) * baseScale * view.zoom
  const height = (dimensions?.height ?? 0) * baseScale * view.zoom
  const xLimit = Math.max(0, (width - 1) / 2)
  const yLimit = Math.max(0, (height - 1) / 2)
  const x = clampOffset(view.x, xLimit)
  const y = clampOffset(view.y, yLimit)

  function move(dx, dy) {
    setView((current) => ({
      ...current,
      x: clampOffset(current.x + dx, xLimit),
      y: clampOffset(current.y + dy, yLimit),
    }))
  }

  function startDrag(event) {
    if (!dimensions || busy || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY }
  }

  function dragImage(event) {
    if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const size = event.currentTarget.clientWidth * .76
    move((event.clientX - drag.current.x) / size, (event.clientY - drag.current.y) / size)
    drag.current = { x: event.clientX, y: event.clientY }
  }

  function moveWithKeys(event) {
    const arrows = { ArrowLeft: [-.035, 0], ArrowRight: [.035, 0], ArrowUp: [0, -.035], ArrowDown: [0, .035] }
    const delta = arrows[event.key]
    if (!delta || busy) return
    event.preventDefault()
    move(...delta)
  }

  async function applyCrop() {
    if (!dimensions || busy) return
    onBusy(true)
    setError('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = cropSize
      const context = canvas.getContext('2d')
      context.drawImage(imageRef.current, ((1 - width) / 2 + x) * cropSize, ((1 - height) / 2 + y) * cropSize, width * cropSize, height * cropSize)
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', .92))
      if (!blob) throw new Error('Image encoding failed')
      const extension = blob.type === 'image/webp' ? 'webp' : 'png'
      onApply(new File([blob], 'profile-photo.' + extension, { type: blob.type }))
    } catch {
      setError('사진을 적용하지 못했어요. 다시 시도해 주세요.')
    } finally {
      onBusy(false)
    }
  }

  return (
    <div className="avatar-crop-editor">
      <div className="avatar-crop-stage" ref={stageRef} tabIndex={0} role="group" aria-label="원형 사진 자르기" aria-describedby="avatar-crop-help"
        onKeyDown={moveWithKeys} onPointerDown={startDrag} onPointerMove={dragImage} onLostPointerCapture={() => { drag.current = null }}>
        <div className="avatar-crop-area">
          <img ref={imageRef} src={source} alt="" draggable={false}
            style={{ width: width * 100 + '%', height: height * 100 + '%', left: (50 + x * 100) + '%', top: (50 + y * 100) + '%' }}
            onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
            onError={() => setError('이미지를 열 수 없어요. 다른 사진을 선택해 주세요.')} />
          <div className="avatar-crop-guide" />
        </div>
      </div>
      <p id="avatar-crop-help">사진을 드래그하거나 방향키로 위치를 조절하세요.</p>
      <div className="avatar-crop-controls">
        <label htmlFor="avatar-crop-zoom">확대</label>
        <input id="avatar-crop-zoom" type="range" min="1" max="3" step=".01" value={view.zoom} disabled={!dimensions || busy}
          onChange={(event) => setView({ x, y, zoom: Number(event.target.value) })} />
        <button type="button" className="profile-avatar-action" disabled={!dimensions || busy} onClick={() => setView(initialView)}>초기화</button>
      </div>
      {error && <p className="profile-avatar-error" role="alert">{error}</p>}
      <div className="standard-modal-actions">
        <button type="button" className="standard-modal-primary" disabled={!dimensions || busy} onClick={applyCrop}>{busy ? <BounceLoader label="사진 적용 중…" /> : '적용하기'}</button>
        <button type="button" className="standard-modal-secondary" disabled={busy} onClick={onCancel}>취소하기</button>
      </div>
    </div>
  )
}
