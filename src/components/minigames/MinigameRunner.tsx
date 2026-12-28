import React from 'react';
import { Difficulty, MinigameId, MinigameResult } from '../../types/game';
import { CasinoGeneratorsGame } from './CasinoGeneratorsGame';
import { FleecaHackGame } from './FleecaHackGame';
import { LightsOutGame } from './LightsOutGame';
import { LockpickGame } from './LockpickGame';
import { ThermiteGame } from './ThermiteGame';
import { UntangleGame } from './UntangleGame';
import { VarSimulationGame } from './VarSimulationGame';
import { VaultCodesGame } from './VaultCodesGame';

interface MinigameRunnerProps {
  minigameId: MinigameId;
  difficulty: Difficulty;
  contextLabel?: string;
  onComplete: (result: MinigameResult) => void;
}

export const MinigameRunner: React.FC<MinigameRunnerProps> = ({
  minigameId,
  difficulty,
  contextLabel,
  onComplete,
}) => {
  switch (minigameId) {
    case 'lockpick':
      return <LockpickGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'thermite':
      return <ThermiteGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'fleeca':
      return <FleecaHackGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'untangle':
      return <UntangleGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'var':
      return <VarSimulationGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'generators':
      return <CasinoGeneratorsGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'lightsout':
      return <LightsOutGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
    case 'vaultcodes':
      return <VaultCodesGame difficulty={difficulty} contextLabel={contextLabel} onComplete={onComplete} />;
  }
};
