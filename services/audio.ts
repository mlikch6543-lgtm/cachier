
export const playBeep = () => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    // High pitched short beep like a real POS scanner
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(1046.50, audioContext.currentTime); // C6
    
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.1, audioContext.currentTime + 0.01);
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.1);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.1);
  } catch (e) {
    console.warn('Audio synthesis failed', e);
  }
};

export const playErrorSound = () => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Create dual oscillators for a discordant "buzz" alarm sound
    const osc1 = audioContext.createOscillator();
    const osc2 = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    osc1.connect(gainNode);
    osc2.connect(gainNode);
    gainNode.connect(audioContext.destination);

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(220, audioContext.currentTime); // A3
    
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(233.08, audioContext.currentTime); // Bb3 (Discordant with A)

    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.1, audioContext.currentTime + 0.01);
    gainNode.gain.linearRampToValueAtTime(0.05, audioContext.currentTime + 0.3); // Slight decay
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.5);

    osc1.start(audioContext.currentTime);
    osc2.start(audioContext.currentTime);
    osc1.stop(audioContext.currentTime + 0.5);
    osc2.stop(audioContext.currentTime + 0.5);
  } catch (e) {
    console.warn('Audio synthesis failed', e);
  }
};
