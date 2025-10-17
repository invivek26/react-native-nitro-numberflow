#pragma once

#include "HybridNumberFlowTurboSpec.hpp"
#include <string>
#include <vector>
#include <unordered_map>
#include <memory>

namespace nitronumberflow {

class HybridNumberFlowTurbo : public HybridNumberFlowTurboSpec {
public:
    explicit HybridNumberFlowTurbo() : HybridNumberFlowTurboSpec() {}

    // Number formatting
    std::string formatNumber(double value, const FormatOptions& options) override;
    
    // Digit operations
    std::vector<DigitInfo> splitIntoDigits(const std::string& formattedValue) override;
    
    // Animation state management
    AnimationState createAnimationState(const std::string& id, const std::vector<DigitInfo>& digits) override;
    std::vector<double> calculateAnimationPositions(const std::vector<DigitInfo>& digits, double lineHeight) override;
    void updateAnimationState(AnimationState& state, const std::vector<DigitInfo>& newDigits, double lineHeight) override;
    
    // Animation control
    std::shared_ptr<Promise<void>> startAnimation(const std::string& stateId, const AnimationConfig& config) override;
    void stopAnimation(const std::string& stateId) override;
    void destroyAnimationState(const std::string& stateId) override;
    double getAnimationProgress(const std::string& stateId) override;

private:
    // Animation state storage
    std::unordered_map<std::string, AnimationState> _animationStates;
    
    // Helper methods
    std::string formatCompactNumber(double value, int fixedDecimal, bool fixedOnlyForCompact, 
                                   bool useGrouping, const std::string& locale);
    bool isDigit(char c);
    double calculateTargetPosition(int digit, double lineHeight);
};

} // namespace nitronumberflow