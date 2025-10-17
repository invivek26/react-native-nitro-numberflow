import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import type { ViewProps, TextStyle, ViewStyle } from 'react-native'
import { NitroModules } from 'react-native-nitro-modules'
import type { NumberFlowTurbo, FormatOptions, AnimationConfig } from './specs/NumberFlowTurbo.nitro'

export interface NumberFlowProps extends Omit<ViewProps, 'style'> {
  /** The numeric value to be displayed and animated. */
  value: number
  /** Whether to show the minus sign. */
  showMinusSign?: boolean
  /** Whether to show the plus sign. */
  showPlusSign?: boolean
  /** Number of decimal places to show in normal notation. */
  toFixed?: number
  /** Whether to include commas in the number formatting (e.g., 1,000). */
  useGrouping?: boolean
  /** Custom formatted text to display instead of the numeric value. */
  formattedText?: string
  /** The locale to use for number formatting. Defaults to "en-US". */
  locale?: string
  /** Whether to enable compact notation (e.g., 1K, 1M). */
  enableCompactNotation?: boolean
  /** Number of decimal places to show in compact notation. */
  compactToFixed?: number
  /** If true, only applies decimal fixing for compact notation. */
  fixedOnlyForCompact?: boolean
  /** Style for the container wrapping the digits. */
  containerStyle?: ViewStyle
  /** Style for the primary text component. */
  textStyle?: TextStyle
  /** Style for the number text components. */
  numberStyle?: TextStyle
  /** Style for non-numeric characters (commas, dots, signs, compact notation). */
  separatorStyle?: TextStyle
  /** Animation configuration */
  animationConfig?: {
    /** Enable or disable animations (default: true) */
    enabled?: boolean
    /** Enable or disable animation on initial mount (default: true) */
    animateOnMount?: boolean
    /** Delay between each digit animation in ms (default: 20) */
    digitDelay?: number
    /** Spring animation mass (default: 0.8) */
    mass?: number
    /** Spring animation stiffness (default: 75) */
    stiffness?: number
    /** Spring animation damping (default: 15) */
    damping?: number
  }
  /** Whether to show the dollar sign. */
  showDollarSign?: boolean
  /** Whether to show the percentage sign. */
  showPercentageSign?: boolean
}

// Get the Nitro module
const NumberFlowModule = NitroModules.createHybridObject<NumberFlowTurbo>('NumberFlowTurbo')

export const NumberFlow: React.FC<NumberFlowProps> = ({
  value,
  showMinusSign = true,
  showPlusSign = false,
  toFixed,
  useGrouping = false,
  formattedText,
  locale = 'en-US',
  enableCompactNotation,
  compactToFixed,
  fixedOnlyForCompact = true,
  containerStyle,
  textStyle,
  numberStyle,
  separatorStyle,
  animationConfig = {},
  showDollarSign = false,
  showPercentageSign = false,
  ...rest
}) => {
  const [isMounted, setIsMounted] = useState(false)
  const [animationStateId] = useState(() => `numberflow-${Date.now()}-${Math.random()}`)
  const previousValueRef = useRef<number>(value)
  
  const {
    enabled = true,
    animateOnMount = true,
    digitDelay = 20,
    mass = 0.8,
    stiffness = 75,
    damping = 15,
  } = animationConfig

  useEffect(() => {
    setIsMounted(true)
    return () => {
      // Cleanup animation state when component unmounts
      try {
        NumberFlowModule?.destroyAnimationState(animationStateId)
      } catch (error) {
        console.warn('Failed to cleanup NumberFlow animation state:', error)
      }
    }
  }, [animationStateId])

  const formatOptions = useMemo((): FormatOptions => ({
    toFixed,
    useGrouping,
    locale,
    enableCompactNotation,
    compactToFixed,
    fixedOnlyForCompact,
  }), [toFixed, useGrouping, locale, enableCompactNotation, compactToFixed, fixedOnlyForCompact])

  const displayValue = useMemo(() => {
    if (!NumberFlowModule) {
      // Fallback to simple formatting if Nitro module is not available
      return formattedText || value.toLocaleString(locale, {
        useGrouping,
        minimumFractionDigits: toFixed,
        maximumFractionDigits: toFixed,
      })
    }

    try {
      const numberValue = Math.abs(value)
      const formatted = formattedText || NumberFlowModule.formatNumber(numberValue, formatOptions)
      
      // Add signs and symbols
      let result = ''
      if (value < 0 && showMinusSign) result += '-'
      if (value > 0 && showPlusSign) result += '+'
      if (showDollarSign) result += '$'
      result += formatted
      if (showPercentageSign) result += '%'
      
      return result
    } catch (error) {
      console.warn('Failed to format number with Nitro module:', error)
      return formattedText || value.toString()
    }
  }, [
    NumberFlowModule,
    value,
    formattedText,
    formatOptions,
    showMinusSign,
    showPlusSign,
    showDollarSign,
    showPercentageSign,
    locale,
    useGrouping,
    toFixed,
  ])

  const shouldAnimate = enabled && NumberFlowModule && (isMounted ? true : animateOnMount)

  const startAnimation = useCallback(async () => {
    if (!shouldAnimate || !NumberFlowModule) return

    try {
      // Split the display value into digits
      const digits = NumberFlowModule.splitIntoDigits(displayValue)
      
      // Create or update animation state
      NumberFlowModule.createAnimationState(animationStateId, digits)
      
      // Start the animation
      const config: AnimationConfig = {
        mass,
        stiffness,
        damping,
        digitDelay,
      }
      
      await NumberFlowModule.startAnimation(animationStateId, config)
    } catch (error) {
      console.warn('Failed to start NumberFlow animation:', error)
    }
  }, [
    shouldAnimate,
    NumberFlowModule,
    displayValue,
    animationStateId,
    mass,
    stiffness,
    damping,
    digitDelay,
  ])

  // Trigger animation when value changes
  useEffect(() => {
    if (previousValueRef.current !== value && shouldAnimate) {
      startAnimation()
    }
    previousValueRef.current = value
  }, [value, shouldAnimate, startAnimation])

  // If animations are disabled or Nitro module is not available, show simple text
  if (!shouldAnimate || !NumberFlowModule) {
    return (
      <View style={[containerStyle]} {...rest}>
        <Text style={[textStyle, numberStyle]}>{displayValue}</Text>
      </View>
    )
  }

  // For now, we'll show the text directly since the native animation
  // would require native UI components. In a full implementation,
  // this would render individual animated digit components.
  return (
    <View style={[styles.container, containerStyle]} {...rest}>
      <Text style={[textStyle, numberStyle]}>{displayValue}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
})