#include "HybridNumberFlowTurbo.hpp"
#include <algorithm>
#include <sstream>
#include <iomanip>
#include <cmath>
#include <random>

namespace nitronumberflow {

std::string HybridNumberFlowTurbo::formatNumber(double value, const FormatOptions& options) {
    double absValue = std::abs(value);
    
    // Handle compact notation
    if (options.enableCompactNotation.value_or(false)) {
        return formatCompactNumber(
            value,
            options.compactToFixed.value_or(1),
            options.fixedOnlyForCompact.value_or(false),
            options.useGrouping.value_or(false),
            options.locale.value_or("en-US")
        );
    }
    
    // Regular number formatting
    std::ostringstream oss;
    if (options.toFixed.has_value()) {
        oss << std::fixed << std::setprecision(options.toFixed.value()) << value;
    } else {
        oss << value;
    }
    
    std::string result = oss.str();
    
    // Add grouping if requested (simplified implementation)
    if (options.useGrouping.value_or(false) && absValue >= 1000) {
        // Simple comma insertion for thousands
        size_t decimalPos = result.find('.');
        size_t integerEnd = (decimalPos != std::string::npos) ? decimalPos : result.length();
        
        for (int i = integerEnd - 3; i > 0; i -= 3) {
            if (result[i-1] != '-') {
                result.insert(i, ",");
            }
        }
    }
    
    return result;
}

std::string HybridNumberFlowTurbo::formatCompactNumber(double value, int fixedDecimal, 
                                                      bool fixedOnlyForCompact, bool useGrouping, 
                                                      const std::string& locale) {
    double absValue = std::abs(value);
    
    if (absValue < 1000) {
        std::ostringstream oss;
        oss << std::fixed << std::setprecision(fixedOnlyForCompact ? 0 : fixedDecimal) << value;
        return oss.str();
    }
    
    double divisor;
    std::string suffix;
    
    if (absValue >= 1e12) {
        divisor = 1e12;
        suffix = "T";
    } else if (absValue >= 1e9) {
        divisor = 1e9;
        suffix = "B";
    } else if (absValue >= 1e6) {
        divisor = 1e6;
        suffix = "M";
    } else {
        divisor = 1e3;
        suffix = "K";
    }
    
    double compactValue = value / divisor;
    std::ostringstream oss;
    oss << std::fixed << std::setprecision(fixedDecimal) << compactValue;
    
    return oss.str() + suffix;
}

std::vector<DigitInfo> HybridNumberFlowTurbo::splitIntoDigits(const std::string& formattedValue) {
    std::vector<DigitInfo> digits;
    
    for (size_t i = 0; i < formattedValue.length(); ++i) {
        char c = formattedValue[i];
        DigitInfo info;
        info.character = std::string(1, c);
        info.isDigit = isDigit(c);
        info.index = static_cast<double>(i);
        digits.push_back(info);
    }
    
    return digits;
}

bool HybridNumberFlowTurbo::isDigit(char c) {
    return c >= '0' && c <= '9';
}

AnimationState HybridNumberFlowTurbo::createAnimationState(const std::string& id, 
                                                          const std::vector<DigitInfo>& digits) {
    AnimationState state;
    state.id = id;
    state.digits = digits;
    
    // Initialize positions
    state.targetPositions.resize(digits.size(), 0.0);
    state.currentPositions.resize(digits.size(), 0.0);
    
    // Store the state
    _animationStates[id] = state;
    
    return state;
}

std::vector<double> HybridNumberFlowTurbo::calculateAnimationPositions(const std::vector<DigitInfo>& digits, 
                                                                       double lineHeight) {
    std::vector<double> positions;
    
    for (const auto& digit : digits) {
        if (digit.isDigit) {
            int digitValue = std::stoi(digit.character);
            double targetPosition = calculateTargetPosition(digitValue, lineHeight);
            positions.push_back(targetPosition);
        } else {
            positions.push_back(0.0);
        }
    }
    
    return positions;
}

double HybridNumberFlowTurbo::calculateTargetPosition(int digit, double lineHeight) {
    return -lineHeight * digit;
}

void HybridNumberFlowTurbo::updateAnimationState(AnimationState& state, 
                                                const std::vector<DigitInfo>& newDigits, 
                                                double lineHeight) {
    state.digits = newDigits;
    state.targetPositions = calculateAnimationPositions(newDigits, lineHeight);
    
    // Update stored state
    _animationStates[state.id] = state;
}

std::shared_ptr<Promise<void>> HybridNumberFlowTurbo::startAnimation(const std::string& stateId, 
                                                                    const AnimationConfig& config) {
    auto promise = Promise<void>::create();
    
    // In a real implementation, this would trigger platform-specific animation
    // For now, we'll simulate completion
    auto it = _animationStates.find(stateId);
    if (it != _animationStates.end()) {
        // Copy target positions to current positions (instant completion for now)
        it->second.currentPositions = it->second.targetPositions;
        promise->resolve();
    } else {
        promise->reject(std::make_exception_ptr(std::runtime_error("Animation state not found")));
    }
    
    return promise;
}

void HybridNumberFlowTurbo::stopAnimation(const std::string& stateId) {
    // Platform-specific animation stopping would be implemented here
}

void HybridNumberFlowTurbo::destroyAnimationState(const std::string& stateId) {
    _animationStates.erase(stateId);
}

double HybridNumberFlowTurbo::getAnimationProgress(const std::string& stateId) {
    auto it = _animationStates.find(stateId);
    if (it != _animationStates.end()) {
        // Simple progress calculation - in real implementation this would be more sophisticated
        return 1.0; // Always complete for now
    }
    return 0.0;
}

} // namespace nitronumberflow