import Foundation
import NitroModules
import QuartzCore

class HybridNumberFlowTurbo: HybridNumberFlowTurboSpec {
    private var animationStates: [String: AnimationState] = [:]
    private var activeAnimations: [String: CADisplayLink] = [:]
    private var animationStartTimes: [String: CFTimeInterval] = [:]
    
    // MARK: - Number Formatting
    
    func formatNumber(value: Double, options: FormatOptions) throws -> String {
        let absValue = abs(value)
        
        if options.enableCompactNotation == true {
            return formatCompactNumber(
                value: value,
                fixedDecimal: options.compactToFixed ?? 1,
                fixedOnlyForCompact: options.fixedOnlyForCompact ?? false,
                useGrouping: options.useGrouping ?? false,
                locale: options.locale ?? "en-US"
            )
        }
        
        // Regular number formatting
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.locale = Locale(identifier: options.locale ?? "en-US")
        formatter.usesGroupingSeparator = options.useGrouping ?? false
        
        if let toFixed = options.toFixed {
            formatter.minimumFractionDigits = toFixed
            formatter.maximumFractionDigits = toFixed
        }
        
        return formatter.string(from: NSNumber(value: value)) ?? String(value)
    }
    
    private func formatCompactNumber(value: Double, fixedDecimal: Int, fixedOnlyForCompact: Bool, 
                                   useGrouping: Bool, locale: String) -> String {
        let absValue = abs(value)
        
        if absValue < 1000 {
            let formatter = NumberFormatter()
            formatter.minimumFractionDigits = fixedOnlyForCompact ? 0 : fixedDecimal
            formatter.maximumFractionDigits = fixedOnlyForCompact ? 0 : fixedDecimal
            return formatter.string(from: NSNumber(value: value)) ?? String(value)
        }
        
        let (divisor, suffix): (Double, String)
        if absValue >= 1e12 {
            divisor = 1e12
            suffix = "T"
        } else if absValue >= 1e9 {
            divisor = 1e9
            suffix = "B"
        } else if absValue >= 1e6 {
            divisor = 1e6
            suffix = "M"
        } else {
            divisor = 1e3
            suffix = "K"
        }
        
        let compactValue = value / divisor
        let formatter = NumberFormatter()
        formatter.minimumFractionDigits = fixedDecimal
        formatter.maximumFractionDigits = fixedDecimal
        formatter.usesGroupingSeparator = useGrouping
        
        let formattedValue = formatter.string(from: NSNumber(value: compactValue)) ?? String(compactValue)
        return formattedValue + suffix
    }
    
    // MARK: - Digit Operations
    
    func splitIntoDigits(formattedValue: String) throws -> [DigitInfo] {
        return formattedValue.enumerated().map { index, char in
            DigitInfo(
                character: String(char),
                isDigit: char.isNumber,
                index: Double(index)
            )
        }
    }
    
    // MARK: - Animation State Management
    
    func createAnimationState(id: String, digits: [DigitInfo]) throws -> AnimationState {
        let state = AnimationState(
            id: id,
            digits: digits,
            targetPositions: Array(repeating: 0.0, count: digits.count),
            currentPositions: Array(repeating: 0.0, count: digits.count)
        )
        
        animationStates[id] = state
        return state
    }
    
    func calculateAnimationPositions(digits: [DigitInfo], lineHeight: Double) throws -> [Double] {
        return digits.map { digit in
            if digit.isDigit, let digitValue = Int(digit.character) {
                return calculateTargetPosition(digit: digitValue, lineHeight: lineHeight)
            }
            return 0.0
        }
    }
    
    private func calculateTargetPosition(digit: Int, lineHeight: Double) -> Double {
        return -lineHeight * Double(digit)
    }
    
    func updateAnimationState(state: AnimationState, newDigits: [DigitInfo], lineHeight: Double) throws {
        let targetPositions = try calculateAnimationPositions(digits: newDigits, lineHeight: lineHeight)
        
        let updatedState = AnimationState(
            id: state.id,
            digits: newDigits,
            targetPositions: targetPositions,
            currentPositions: state.currentPositions
        )
        
        animationStates[state.id] = updatedState
    }
    
    // MARK: - Animation Control
    
    func startAnimation(stateId: String, config: AnimationConfig) -> Promise<Void> {
        return Promise.create { promise in
            guard var state = self.animationStates[stateId] else {
                promise.reject(error: NSError(domain: "NumberFlowTurbo", code: 1, 
                                            userInfo: [NSLocalizedDescriptionKey: "Animation state not found"]))
                return
            }
            
            // Stop any existing animation
            self.stopAnimation(stateId: stateId)
            
            // Create spring animation using CADisplayLink for smooth 60fps updates
            let displayLink = CADisplayLink(target: self, selector: #selector(self.updateAnimation(_:)))
            displayLink.add(to: .main, forMode: .common)
            
            self.activeAnimations[stateId] = displayLink
            self.animationStartTimes[stateId] = CACurrentMediaTime()
            
            // Store config in state for animation calculations
            self.animationStates[stateId] = state
            
            // Simulate completion after animation duration
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
                if self.activeAnimations[stateId] != nil {
                    // Animation completed
                    state.currentPositions = state.targetPositions
                    self.animationStates[stateId] = state
                    self.stopAnimation(stateId: stateId)
                    promise.resolve(value: ())
                }
            }
        }
    }
    
    @objc private func updateAnimation(_ displayLink: CADisplayLink) {
        let currentTime = CACurrentMediaTime()
        
        for (stateId, startTime) in animationStartTimes {
            guard var state = animationStates[stateId] else { continue }
            
            let elapsed = currentTime - startTime
            let duration = 1.0 // 1 second animation
            let progress = min(elapsed / duration, 1.0)
            
            // Spring easing function
            let springProgress = easeOutElastic(progress)
            
            // Update current positions
            for i in 0..<state.currentPositions.count {
                let start = state.currentPositions[i]
                let target = state.targetPositions[i]
                state.currentPositions[i] = start + (target - start) * springProgress
            }
            
            animationStates[stateId] = state
            
            if progress >= 1.0 {
                stopAnimation(stateId: stateId)
            }
        }
    }
    
    private func easeOutElastic(_ t: Double) -> Double {
        let c4 = (2 * Double.pi) / 3
        return t == 0 ? 0 : t == 1 ? 1 : pow(2, -10 * t) * sin((t * 10 - 0.75) * c4) + 1
    }
    
    func stopAnimation(stateId: String) {
        activeAnimations[stateId]?.invalidate()
        activeAnimations.removeValue(forKey: stateId)
        animationStartTimes.removeValue(forKey: stateId)
    }
    
    func destroyAnimationState(stateId: String) {
        stopAnimation(stateId: stateId)
        animationStates.removeValue(forKey: stateId)
    }
    
    func getAnimationProgress(stateId: String) throws -> Double {
        guard let startTime = animationStartTimes[stateId] else {
            return 0.0
        }
        
        let elapsed = CACurrentMediaTime() - startTime
        let duration = 1.0
        return min(elapsed / duration, 1.0)
    }
    
    // MARK: - HybridObject
    
    var hybridContext = margelo.nitro.HybridContext()
    
    func loadHybridMethods() -> [String: any margelo.nitro.HybridFunction] {
        return [:]
    }
}