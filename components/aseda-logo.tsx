'use client'

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'
import { pickAnimation, type LogoAnimation, type LogoBrand } from '@/lib/pick-animation'
import { FEES_SVG, MAIN_SVG } from '@/lib/logo-svgs'

type AsedaLogoProps = {
  brand?: LogoBrand
  variant?: 'full' | 'compact' | 'text'
  trigger?: 'welcome' | 'random'
  loading?: boolean
  className?: string
  label?: string
}

type AsedaLogoHandle = {
  play: (name: LogoAnimation) => void
  triggerRandom: () => void
}

const BRAND_VIEWBOX: Record<LogoBrand, string> = { main: '0 0 940 456', fees: '0 0 1214 456' }

function svgInner(svg: string): string {
  const start = svg.indexOf('>') + 1
  const end = svg.lastIndexOf('</svg>')
  return svg.slice(start, end).trim()
}

const BRAND_INNER: Record<LogoBrand, string> = {
  main: svgInner(MAIN_SVG),
  fees: svgInner(FEES_SVG),
}

const ANIM_INDEX: Record<LogoBrand, Partial<Record<LogoAnimation, number>>> = {
  main: { foundation: 0, forge: 1, blueprint: 2, loader: 3, modules: 4, doorway: 5 },
  fees: { foundation: 0, forge: 1, blueprint: 2, loader: 3, coins: 4, doorway: 5 },
}

const WELCOME_ANIMATION: LogoAnimation = 'blueprint'
const EASE = 'cubic-bezier(.2,1.4,.4,1)'
const GUARD_MS = 4200

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

export const AsedaLogo = forwardRef<AsedaLogoHandle, AsedaLogoProps>(
  function AsedaLogo(
    {
      brand = 'main',
      variant = 'full',
      trigger = 'random',
      loading = false,
      className = '',
      label,
    }: AsedaLogoProps,
    ref,
  ) {
    const svgRef = useRef<SVGSVGElement>(null)
    const animRef = useRef<Animation[]>([])
    const timerRef = useRef<ReturnType<typeof setTimeout>[]>([])
    const loaderRef = useRef<Animation[]>([])
    const playingRef = useRef(false)
    const guardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const mountedRef = useRef(false)

    const welcomeKey = `aseda-logo-welcome-${brand}`
    const lastKey = `aseda-logo-last-${brand}`

    const lastRef = useRef<LogoAnimation | null>(null)
    useEffect(() => {
      try {
        const raw = sessionStorage.getItem(lastKey)
        if (raw && raw !== 'blueprint') lastRef.current = raw as LogoAnimation
      } catch {
        // Storage unavailable; last animation is not persisted.
      }
    }, [brand, lastKey])

    const persistLast = useCallback((name: LogoAnimation) => {
      lastRef.current = name
      try {
        sessionStorage.setItem(lastKey, name)
      } catch {
        // Storage unavailable.
      }
    }, [lastKey])

    const welcomeShown = useRef(false)
    useEffect(() => {
      try {
        welcomeShown.current = sessionStorage.getItem(welcomeKey) === '1'
      } catch {
        welcomeShown.current = false
      }
    }, [brand, welcomeKey])

    const clear = useCallback(() => {
      const svg = svgRef.current
      if (svg) {
        if (typeof svg.getAnimations === 'function') {
          svg.getAnimations({ subtree: true }).forEach((a) => a.cancel())
        }
        svg.querySelectorAll('.x').forEach((el) => el.remove())
      }
      animRef.current.forEach((a) => a.cancel())
      animRef.current = []
      loaderRef.current.forEach((a) => a.cancel())
      loaderRef.current = []
      timerRef.current.forEach((t) => clearTimeout(t))
      timerRef.current = []
      if (guardTimerRef.current) {
        clearTimeout(guardTimerRef.current)
        guardTimerRef.current = null
      }
      playingRef.current = false
    }, [])

    const register = useCallback((anim: Animation) => {
      animRef.current.push(anim)
      return anim
    }, [])

    const registerLoader = useCallback((anim: Animation) => {
      loaderRef.current.push(anim)
      return anim
    }, [])

    const registerTimer = useCallback((t: ReturnType<typeof setTimeout>) => {
      timerRef.current.push(t)
      return t
    }, [])

    const resetGuard = useCallback(() => {
      if (guardTimerRef.current) {
        clearTimeout(guardTimerRef.current)
        guardTimerRef.current = null
      }
      guardTimerRef.current = setTimeout(() => {
        guardTimerRef.current = null
        playingRef.current = false
      }, GUARD_MS)
    }, [])

    const svgEl = useCallback((el: SVGSVGElement) => {
      svgRef.current = el
    }, [])

    const play = useCallback(
      (name: LogoAnimation) => {
        if (playingRef.current) return
        const svg = svgRef.current
        if (!svg) return
        if (typeof svg.animate !== 'function') return
        clear()
        playingRef.current = true
        resetGuard()

        const q = (sel: string) => svg.querySelector(sel) as SVGElement | null
        const L = [...svg.querySelectorAll<SVGElement>('.l')]
        const F = brand === 'fees' ? [...svg.querySelectorAll<SVGElement>('.f')] : []
        const an = (el: SVGElement | null, k: Keyframe[], dur: number, delay = 0, o: KeyframeAnimationOptions = {}) => {
          if (!el) return
          register(el.animate(k, { duration: dur, delay, fill: 'both', easing: EASE, ...o }))
        }
        const up = [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }]
        const drop = [{ opacity: 0, transform: 'translateY(-160px)' }, { opacity: 1, transform: 'none' }]
        const fade = [{ opacity: 0 }, { opacity: 1 }]
        const i = ANIM_INDEX[brand][name]

        if (i === 0) {
          an(q('.rule'), [
            { transform: 'scaleX(0)' },
            { transform: 'scaleX(3.6)', offset: 0.6 },
            { transform: 'scaleX(1)' },
          ], 1100)
          an(q('.a'), up, 700, 600)
          an(q('.head'), drop, 700, 1100)
          L.forEach((l, j) => an(l, up, 500, 1300 + j * 110))
          an(q('.stop'), drop, 500, 1900)
          if (brand === 'fees') {
            F.forEach((l, j) => an(l, up, 500, 2100 + j * 110))
            an(q('.tag'), fade, 800, 2700)
          } else {
            an(q('.tag'), fade, 800, 2200)
          }
        } else if (i === 1) {
          an(q('.a'), fade, 400)
          L.forEach((l) => an(l, fade, 400, 200))
          if (brand === 'fees') {
            F.forEach((l, j) => an(l, drop, 500, 1350 + j * 90))
          }
          an(q('.rule'), fade, 400)
          an(q('.tag'), fade, 600, 1300)
          an(
            q('.head'),
            [
              { transform: 'none' },
              { transform: 'translate(0,-50px)', offset: 0.5 },
              { transform: 'translate(610px,155px)' },
            ],
            900,
            300,
            { easing: 'ease-in', fill: 'none' },
          )
          an(
            q('.stop'),
            [{ transform: 'scale(0)' }, { transform: 'scale(2.2)' }, { transform: 'scale(1)' }],
            500,
            1200,
          )
          for (let k = 0; k < 14; k++) {
            const c = document.createElementNS(svg.namespaceURI, 'circle')
            c.setAttribute('class', 'x')
            c.setAttribute('cx', '807')
            c.setAttribute('cy', '219')
            c.setAttribute('r', String(3 + (k % 3) * 2))
            c.setAttribute('fill', k % 2 ? '#E15A1E' : '#E0A93B')
            svg.append(c)
            const t = (k / 14) * 6.283
            register(
              c.animate(
                [
                  { opacity: 0 },
                  { opacity: 1, offset: 0.01 },
                  { opacity: 0, transform: `translate(${Math.cos(t) * 110}px,${Math.sin(t) * 90 + 30}px)` },
                ],
                { duration: 800, delay: 1200, fill: 'both', easing: 'ease-out' },
              ),
            )
          }
        } else if (i === 2) {
          const targets: SVGElement[] = [q('.a'), q('.head'), ...L.map((l) => l.firstElementChild as SVGElement | null)].filter((e): e is SVGElement => e !== null)
          if (brand === 'fees') targets.push(...F.map((l) => l.firstElementChild as SVGElement | null).filter((e): e is SVGElement => e !== null))
          targets.forEach((p, j) => {
            p.setAttribute('pathLength', '1')
            const w = p.closest('.word')
            p.style.stroke = w ? 'var(--ink)' : '#E15A1E'
            p.style.strokeWidth = (w || p.closest('.fees')) ? '26' : '3'
            register(
              p.animate(
                [
                  { strokeDasharray: 1, strokeDashoffset: 1, fillOpacity: 0 },
                  { strokeDasharray: 1, strokeDashoffset: 0, fillOpacity: 0, offset: 0.7 },
                  { strokeDasharray: 1, strokeDashoffset: 0, fillOpacity: 1 },
                ],
                { duration: 2200, delay: j * 180, fill: 'both', easing: 'ease-in-out' },
              ),
            )
          })
          an(q('.stop'), drop, 500, 2700)
          an(q('.rule'), [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 600, 2600)
          an(q('.tag'), fade, 700, 2900)
        } else if (i === 3) {
          const loop = loading
          const o = { iterations: loop ? Infinity : 1, easing: 'ease-in-out' as const }
          const targets = brand === 'fees' ? [...L, ...F] : L
          targets.forEach((l, j) => {
            const dur = brand === 'fees' ? 1800 : 1600
            const delay = brand === 'fees' ? j * 120 : j * 160
            register(
              l.animate(
                [
                  { transform: 'none' },
                  { transform: 'translateY(-30px)', offset: 0.1 },
                  { transform: 'none', offset: 0.22 },
                  { transform: 'none' },
                ],
                { duration: dur, delay, fill: 'both', ...o },
              ),
            )
          })
          const stopAnim = q('.stop')?.animate(
            [
              { transform: 'none' },
              { transform: 'translateY(-70px)', offset: 0.15 },
              { transform: 'scale(1.4,0.6)', offset: 0.3 },
              { transform: 'none', offset: 0.4 },
              { transform: 'none' },
            ],
            { duration: 1600, delay: 800, fill: 'both', ...o },
          )
          if (stopAnim) registerLoader(stopAnim)
          const headAnim = q('.head')?.animate(
            [{ transform: 'none' }, { transform: 'translateY(-22px)' }, { transform: 'none' }],
            { duration: 800, delay: 0, fill: 'both', ...o },
          )
          if (headAnim) registerLoader(headAnim)
        } else if (i === 4) {
          if (brand === 'main') {
            const tagEl = q('.tag')
            if (tagEl) tagEl.style.display = 'none'
            const t = document.createElementNS(svg.namespaceURI, 'text')
            t.setAttribute('class', 'mod x')
            t.setAttribute('x', '340')
            t.setAttribute('y', '320')
            svg.append(t)
            ;['Records', 'Accounting', 'Records', 'Accounting', 'Fees'].forEach((m, j) => {
              registerTimer(
                setTimeout(() => {
                  t.textContent = m
                  register(
                    t.animate(
                      [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }],
                      { duration: 220, fill: 'both', easing: EASE },
                    ),
                  )
                }, 300 + j * 380),
              )
            })
          } else {
            for (let k = 0; k < 5; k++) {
              const c = document.createElementNS(svg.namespaceURI, 'ellipse')
              c.setAttribute('class', 'x')
              c.setAttribute('cx', '1010')
              c.setAttribute('cy', '110')
              c.setAttribute('rx', '34')
              c.setAttribute('ry', '13')
              c.setAttribute('fill', '#E0A93B')
              svg.append(c)
              register(
                c.animate(
                  [
                    { opacity: 0, transform: 'translateY(-200px)' },
                    { opacity: 1, transform: `translateY(${-k * 18}px)`, offset: 0.3 },
                    { opacity: 1, transform: `translateY(${-k * 18}px)`, offset: 0.8 },
                    { opacity: 0, transform: `translateY(${-k * 18}px)` },
                  ],
                  { duration: 2200, delay: k * 180, fill: 'both', easing: 'ease-in' },
                ),
              )
            }
            F.forEach((l, j) =>
              an(l, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'none' }], 450, 2100 + j * 100),
            )
          }
        } else if (i === 5) {
          const at = brand === 'fees' ? '15% 45%' : '19% 45%'
          register(
            svg.animate(
              [
                { clipPath: `circle(0% at ${at})` },
                { clipPath: `circle(4% at ${at})`, offset: 0.3 },
                { clipPath: `circle(4% at ${at})`, offset: 0.45 },
                { clipPath: `circle(130% at ${at})` },
              ],
              { duration: 2200, delay: 0, fill: 'both', easing: 'ease-in-out' },
            ),
          )
        }
      },
      [brand, clear, register, registerLoader, registerTimer, resetGuard],
    )

    const startLoader = useCallback(() => {
      if (playingRef.current) return
      play('loader')
    }, [play])

    useEffect(() => {
      mountedRef.current = true
      return () => {
        mountedRef.current = false
        clear()
      }
    }, [clear])

    useEffect(() => {
      if (reducedMotion() || !mountedRef.current) return
      if (trigger === 'welcome' && !welcomeShown.current) {
        welcomeShown.current = true
        try {
          sessionStorage.setItem(welcomeKey, '1')
        } catch {
          // Storage unavailable.
        }
        play(WELCOME_ANIMATION)
      } else if (trigger === 'random') {
        play(pickAnimation(brand, lastRef.current))
      }
    }, [])

    useEffect(() => {
      if (!mountedRef.current || reducedMotion()) return
      if (trigger === 'welcome') {
        if (!welcomeShown.current) {
          welcomeShown.current = true
          try {
            sessionStorage.setItem(welcomeKey, '1')
          } catch {
            // Storage unavailable.
          }
          play(WELCOME_ANIMATION)
        }
      } else if (trigger === 'random') {
        play(pickAnimation(brand, lastRef.current))
      }
    }, [trigger, brand, play, welcomeShown])

    useEffect(() => {
      if (reducedMotion()) return
      if (loading) {
        startLoader()
      } else {
        clear()
      }
    }, [loading, startLoader, clear])

    useImperativeHandle(
      ref,
      () => ({
        play: (name: LogoAnimation) => {
          play(name)
        },
        triggerRandom: () => {
          play(pickAnimation(brand, lastRef.current))
        },
      }),
      [brand, play, clear],
    )

    const viewBox = BRAND_VIEWBOX[brand]
    const inner = BRAND_INNER[brand]
    const aria = label ?? (brand === 'fees' ? 'Aseda Fees' : 'Aseda')

    if (variant === 'text') {
      return (
        <span className={['aseda-logo', className].filter(Boolean).join(' ')} aria-label={aria}>
          {brand === 'fees' ? 'Aseda Fees' : 'Aseda'}
        </span>
      )
    }

    const classNames = ['aseda-logo', `brand-${brand}`, `variant-${variant}`, ...className.split(/\s+/)].filter(Boolean).join(' ')

    return (
      <div className={classNames} style={{ display: 'inline-flex', alignItems: 'center' }}>
        <svg
          ref={svgEl}
          className="aseda-logo-svg"
          viewBox={viewBox}
          role="img"
          aria-label={aria}
          preserveAspectRatio="xMidYMid meet"
          dangerouslySetInnerHTML={{ __html: inner }}
        />
      </div>
    )
  },
)

export type { AsedaLogoHandle }
export type { AsedaLogoProps }
