import type { HybridObject } from 'react-native-nitro-modules'

export interface FormatOptions {
  toFixed?: number
  useGrouping?: boolean
  locale?: string
  enableCompactNotation?: boolean
  compactToFixed?: number
  fixedOnlyForCompact?: boolean
}

export interface DigitInfo {
  character: string
  isDigit: boolean
  index: number
}

export interface AnimationState {
  id: string
  digits: DigitInfo[]
  targetPositions: number[]
  currentPositions: number[]
}

export interface AnimationConfig {
  mass: number
  stiffness: number
  damping: number
  digitDelay: number
}

/**
 * High-performance NumberFlow Turbo module for native number formatting and animation
 */
export interface NumberFlowTurbo extends HybridObject<{ ios: 'swift', android: 'kotlin' }> {
  /**
   * Format a number with the given options
   */
  formatNumber(value: number, options: FormatOptions): string
  
  /**
   * Split formatted text into digit information
   */
  splitIntoDigits(formattedValue: string): DigitInfo[]
  
  /**
   * Create an animation state for a set of digits
   */
  createAnimationState(id: string, digits: DigitInfo[]): AnimationState
  
  /**
   * Calculate target positions for digit animations
   */
  calculateAnimationPositions(digits: DigitInfo[], lineHeight: number): number[]
  
  /**
   * Update animation state with new target values
   */
  updateAnimationState(state: AnimationState, newDigits: DigitInfo[], lineHeight: number): void
  
  /**
   * Start native animation with the given configuration
   */
  startAnimation(stateId: string, config: AnimationConfig): Promise<void>
  
  /**
   * Stop animation for the given state
   */
  stopAnimation(stateId: string): void
  
  /**
   * Clean up animation state
   */
  destroyAnimationState(stateId: string): void
  
  /**
   * Get current animation progress (0.0 to 1.0)
   */
  getAnimationProgress(stateId: string): number
}