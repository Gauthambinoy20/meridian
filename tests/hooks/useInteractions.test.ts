import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { createRef } from 'react'
import {
  useParallaxTilt,
  useMagneticSnap,
  useGlobalParallax,
  useSmoothScroll,
} from '@/hooks/useInteractions'

function makeElementRef() {
  const el = document.createElement('div')
  // jsdom returns zeros for getBoundingClientRect; stub a usable rect.
  el.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON() {} }) as DOMRect
  document.body.appendChild(el)
  const ref = createRef<HTMLElement>()
  ;(ref as { current: HTMLElement }).current = el
  return { el, ref }
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('useParallaxTilt', () => {
  it('does nothing when the ref is empty', () => {
    const ref = createRef<HTMLElement>()
    expect(() => renderHook(() => useParallaxTilt(ref))).not.toThrow()
  })

  it('tilts the element toward the cursor on mousemove', () => {
    const { el, ref } = makeElementRef()
    renderHook(() => useParallaxTilt(ref, 8))
    el.dispatchEvent(new MouseEvent('mousemove', { clientX: 200, clientY: 100 }))
    // bottom-right corner => x=0.5, y=0.5 => rotateY=+4, rotateX=-4
    expect(el.style.transform).toContain('rotateY(4deg)')
    expect(el.style.transform).toContain('rotateX(-4deg)')
    expect(el.style.transform).toContain('scale(1.02)')
  })

  it('resets the transform on mouseleave', () => {
    const { el, ref } = makeElementRef()
    renderHook(() => useParallaxTilt(ref))
    el.dispatchEvent(new MouseEvent('mousemove', { clientX: 200, clientY: 100 }))
    el.dispatchEvent(new MouseEvent('mouseleave'))
    expect(el.style.transform).toContain('scale(1)')
    expect(el.style.transform).toContain('rotateY(0deg)')
  })

  it('removes its listeners on unmount', () => {
    const { el, ref } = makeElementRef()
    const remove = vi.spyOn(el, 'removeEventListener')
    const { unmount } = renderHook(() => useParallaxTilt(ref))
    unmount()
    expect(remove).toHaveBeenCalledWith('mousemove', expect.any(Function))
    expect(remove).toHaveBeenCalledWith('mouseleave', expect.any(Function))
  })
})

describe('useMagneticSnap', () => {
  it('pulls the element toward a nearby cursor', () => {
    const { el, ref } = makeElementRef()
    renderHook(() => useMagneticSnap(ref, 0.3, 100))
    // centre is (100, 50); cursor 10px to the right is within range.
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 110, clientY: 50 }))
    expect(el.style.transform).toMatch(/^translate\([^0]/)
    expect(el.style.transform).not.toBe('translate(0px, 0px)')
  })

  it('leaves the element put when the cursor is out of range', () => {
    const { el, ref } = makeElementRef()
    renderHook(() => useMagneticSnap(ref, 0.3, 100))
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 9999, clientY: 9999 }))
    expect(el.style.transform).toBe('translate(0px, 0px)')
  })

  it('resets on mouseleave', () => {
    const { el, ref } = makeElementRef()
    renderHook(() => useMagneticSnap(ref))
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 105, clientY: 50 }))
    el.dispatchEvent(new MouseEvent('mouseleave'))
    expect(el.style.transform).toBe('translate(0px, 0px)')
  })

  it('cleans up its window listener on unmount', () => {
    const { ref } = makeElementRef()
    const remove = vi.spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => useMagneticSnap(ref))
    unmount()
    expect(remove).toHaveBeenCalledWith('mousemove', expect.any(Function))
  })
})

describe('useGlobalParallax', () => {
  it('writes normalised parallax CSS vars on mousemove', () => {
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 500, configurable: true })
    renderHook(() => useGlobalParallax())
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 1000, clientY: 500 }))
    // bottom-right => (1 - 0.5)*2 = 1 on both axes
    expect(document.documentElement.style.getPropertyValue('--parallax-x')).toBe('1')
    expect(document.documentElement.style.getPropertyValue('--parallax-y')).toBe('1')
  })

  it('removes the window listener on unmount', () => {
    const remove = vi.spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => useGlobalParallax())
    unmount()
    expect(remove).toHaveBeenCalledWith('mousemove', expect.any(Function))
  })
})

describe('useSmoothScroll', () => {
  it('attaches a non-passive wheel listener to the element', () => {
    const { el, ref } = makeElementRef()
    const add = vi.spyOn(el, 'addEventListener')
    renderHook(() => useSmoothScroll(ref))
    expect(add).toHaveBeenCalledWith('wheel', expect.any(Function), { passive: false })
  })

  it('prevents default and drives an rAF animation on wheel', () => {
    const rafSpy = vi.spyOn(globalThis, 'requestAnimationFrame').mockReturnValue(1 as unknown as number)
    const { el, ref } = makeElementRef()
    renderHook(() => useSmoothScroll(ref))

    const evt = new WheelEvent('wheel', { deltaY: 100, cancelable: true })
    el.dispatchEvent(evt)
    expect(evt.defaultPrevented).toBe(true)
    expect(rafSpy).toHaveBeenCalled()
  })

  it('cancels the animation frame and removes the listener on unmount', () => {
    const cancelSpy = vi.spyOn(globalThis, 'cancelAnimationFrame')
    const { el, ref } = makeElementRef()
    const remove = vi.spyOn(el, 'removeEventListener')
    const { unmount } = renderHook(() => useSmoothScroll(ref))
    unmount()
    expect(remove).toHaveBeenCalledWith('wheel', expect.any(Function))
    expect(cancelSpy).toHaveBeenCalled()
  })
})
