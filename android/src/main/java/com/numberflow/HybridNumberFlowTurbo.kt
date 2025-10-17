package com.numberflow

import android.animation.ValueAnimator
import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import com.margelo.nitro.core.*
import kotlinx.coroutines.*
import java.text.NumberFormat
import java.util.*
import kotlin.math.*

class HybridNumberFlowTurbo: HybridNumberFlowTurboSpec() {
    
    private val animationStates = mutableMapOf<String, AnimationState>()
    private val activeAnimators = mutableMapOf<String, ValueAnimator>()
    private val coroutineScope = CoroutineScope(Dispatchers.Main + SupervisorJob())
    
    // MARK: - Number Formatting
    
    override fun formatNumber(value: Double, options: FormatOptions): String {
        val absValue = abs(value)
        
        if (options.enableCompactNotation == true) {
            return formatCompactNumber(
                value = value,
                fixedDecimal = options.compactToFixed ?: 1,
                fixedOnlyForCompact = options.fixedOnlyForCompact ?: false,
                useGrouping = options.useGrouping ?: false,
                locale = options.locale ?: "en-US"
            )
        }
        
        // Regular number formatting
        val locale = Locale.forLanguageTag(options.locale ?: "en-US")
        val formatter = NumberFormat.getNumberInstance(locale)
        formatter.isGroupingUsed = options.useGrouping ?: false
        
        options.toFixed?.let { toFixed ->
            formatter.minimumFractionDigits = toFixed
            formatter.maximumFractionDigits = toFixed
        }
        
        return formatter.format(value)
    }
    
    private fun formatCompactNumber(
        value: Double, 
        fixedDecimal: Int, 
        fixedOnlyForCompact: Boolean,
        useGrouping: Boolean, 
        locale: String
    ): String {
        val absValue = abs(value)
        
        if (absValue < 1000) {
            val formatter = NumberFormat.getNumberInstance(Locale.forLanguageTag(locale))
            formatter.minimumFractionDigits = if (fixedOnlyForCompact) 0 else fixedDecimal
            formatter.maximumFractionDigits = if (fixedOnlyForCompact) 0 else fixedDecimal
            return formatter.format(value)
        }
        
        val (divisor, suffix) = when {
            absValue >= 1e12 -> 1e12 to "T"
            absValue >= 1e9 -> 1e9 to "B"
            absValue >= 1e6 -> 1e6 to "M"
            else -> 1e3 to "K"
        }
        
        val compactValue = value / divisor
        val formatter = NumberFormat.getNumberInstance(Locale.forLanguageTag(locale))
        formatter.minimumFractionDigits = fixedDecimal
        formatter.maximumFractionDigits = fixedDecimal
        formatter.isGroupingUsed = useGrouping
        
        return formatter.format(compactValue) + suffix
    }
    
    // MARK: - Digit Operations
    
    override fun splitIntoDigits(formattedValue: String): Array<DigitInfo> {
        return formattedValue.mapIndexed { index, char ->
            DigitInfo(
                character = char.toString(),
                isDigit = char.isDigit(),
                index = index.toDouble()
            )
        }.toTypedArray()
    }
    
    // MARK: - Animation State Management
    
    override fun createAnimationState(id: String, digits: Array<DigitInfo>): AnimationState {
        val state = AnimationState(
            id = id,
            digits = digits,
            targetPositions = DoubleArray(digits.size) { 0.0 },
            currentPositions = DoubleArray(digits.size) { 0.0 }
        )
        
        animationStates[id] = state
        return state
    }
    
    override fun calculateAnimationPositions(digits: Array<DigitInfo>, lineHeight: Double): DoubleArray {
        return digits.map { digit ->
            if (digit.isDigit) {
                val digitValue = digit.character.toIntOrNull() ?: 0
                calculateTargetPosition(digitValue, lineHeight)
            } else {
                0.0
            }
        }.toDoubleArray()
    }
    
    private fun calculateTargetPosition(digit: Int, lineHeight: Double): Double {
        return -lineHeight * digit
    }
    
    override fun updateAnimationState(state: AnimationState, newDigits: Array<DigitInfo>, lineHeight: Double) {
        val targetPositions = calculateAnimationPositions(newDigits, lineHeight)
        
        val updatedState = AnimationState(
            id = state.id,
            digits = newDigits,
            targetPositions = targetPositions,
            currentPositions = state.currentPositions
        )
        
        animationStates[state.id] = updatedState
    }
    
    // MARK: - Animation Control
    
    override fun startAnimation(stateId: String, config: AnimationConfig): Promise<Unit> {
        return Promise.create { promise ->
            val state = animationStates[stateId]
            if (state == null) {
                promise.reject(Exception("Animation state not found"))
                return@create
            }
            
            // Stop any existing animation
            stopAnimation(stateId)
            
            // Create spring animation using ValueAnimator with Choreographer
            val animator = ValueAnimator.ofFloat(0f, 1f).apply {
                duration = 1000L // 1 second
                
                addUpdateListener { valueAnimator ->
                    val progress = valueAnimator.animatedValue as Float
                    val springProgress = easeOutElastic(progress.toDouble())
                    
                    // Update current positions using spring interpolation
                    for (i in state.currentPositions.indices) {
                        val start = state.currentPositions[i]
                        val target = state.targetPositions[i]
                        state.currentPositions[i] = start + (target - start) * springProgress
                    }
                    
                    animationStates[stateId] = state
                }
                
                doOnEnd {
                    // Animation completed
                    state.currentPositions = state.targetPositions.clone()
                    animationStates[stateId] = state
                    activeAnimators.remove(stateId)
                    promise.resolve(Unit)
                }
            }
            
            activeAnimators[stateId] = animator
            animator.start()
        }
    }
    
    private fun easeOutElastic(t: Double): Double {
        val c4 = (2 * PI) / 3
        return when {
            t == 0.0 -> 0.0
            t == 1.0 -> 1.0
            else -> 2.0.pow(-10 * t) * sin((t * 10 - 0.75) * c4) + 1
        }
    }
    
    override fun stopAnimation(stateId: String) {
        activeAnimators[stateId]?.cancel()
        activeAnimators.remove(stateId)
    }
    
    override fun destroyAnimationState(stateId: String) {
        stopAnimation(stateId)
        animationStates.remove(stateId)
    }
    
    override fun getAnimationProgress(stateId: String): Double {
        val animator = activeAnimators[stateId] ?: return 0.0
        return (animator.animatedValue as? Float)?.toDouble() ?: 0.0
    }
    
    // MARK: - Lifecycle
    
    override fun destroy() {
        super.destroy()
        coroutineScope.cancel()
        activeAnimators.values.forEach { it.cancel() }
        activeAnimators.clear()
        animationStates.clear()
    }
}