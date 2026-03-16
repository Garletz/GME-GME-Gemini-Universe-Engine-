// ============================================
// App — Root Component
// Hub ↔ Warp ↔ Universe navigation
// ============================================
import React, { useState, useCallback, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import SpaceHub from './scenes/SpaceHub';
import UniverseView from './scenes/UniverseView';
import HubOverlay from './components/ui/HubOverlay';
import UniverseOverlay from './components/ui/UniverseOverlay';
import UniverseSelector from './components/ui/UniverseSelector';
import WarpTransition from './components/effects/WarpTransition';
import CellDetailPanel from './components/ui/CellDetailPanel';
import ObserverHUD from './components/ui/ObserverHUD';
import { generateUniverseItems } from './config/sampleData';
import { useAgentStore } from './store/agentStore';
import type { ViewMode, UniverseTheme } from './types';
import type { CellData } from './types';

type TransitionState = 'none' | 'warp-in' | 'warp-out';

const App: React.FC = () => {
    const [viewMode, setViewMode] = useState<ViewMode>('hub');
    const [activeUniverse, setActiveUniverse] = useState<UniverseTheme | null>(null);
    const [transition, setTransition] = useState<TransitionState>('none');
    const [pendingUniverse, setPendingUniverse] = useState<UniverseTheme | null>(null);
    const [selectedItem, setSelectedItem] = useState<CellData | null>(null);

    const allItems = useMemo(() => generateUniverseItems(), []);

    // Enter universe
    const handleEnterUniverse = useCallback((theme: UniverseTheme) => {
        setPendingUniverse(theme);
        setTransition('warp-in');
        setSelectedItem(null);
        // Reset scene for new universe
        useAgentStore.getState().resetAll();
    }, []);

    const handleWarpInComplete = useCallback(() => {
        if (pendingUniverse) {
            setActiveUniverse(pendingUniverse);
            setViewMode('universe');
            useAgentStore.getState().setTargetUniverse(pendingUniverse.id);
            setPendingUniverse(null);
        }
        setTransition('none');
    }, [pendingUniverse]);

    // Exit universe
    const handleExitUniverse = useCallback(() => {
        setTransition('warp-out');
        setSelectedItem(null);
    }, []);

    const handleWarpOutComplete = useCallback(() => {
        setViewMode('hub');
        setActiveUniverse(null);
        useAgentStore.getState().resetAll();
        setTransition('none');
    }, []);

    // Quick-switch universe
    const handleSwitchUniverse = useCallback((theme: UniverseTheme) => {
        if (theme.id === activeUniverse?.id) return;
        setPendingUniverse(theme);
        setTransition('warp-in');
        setSelectedItem(null);
        useAgentStore.getState().resetAll();
    }, [activeUniverse?.id]);

    const handleItemClick = useCallback((item: CellData) => {
        setSelectedItem((prev) => (prev?.id === item.id ? null : item));
    }, []);

    const currentItems = activeUniverse ? allItems[activeUniverse.id] || [] : [];

    return (
        <div className="app-root">
            <AnimatePresence mode="wait">
                {/* ── Hub View ── */}
                {viewMode === 'hub' && transition === 'none' && (
                    <motion.div
                        key="hub"
                        className="scene-container"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                    >
                        <SpaceHub onEnterUniverse={handleEnterUniverse} />
                        <HubOverlay />
                    </motion.div>
                )}

                {/* ── Universe View ── */}
                {viewMode === 'universe' && activeUniverse && transition === 'none' && (
                    <motion.div
                        key={`universe-${activeUniverse.id}`}
                        className="scene-container"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                    >
                        <UniverseView
                            theme={activeUniverse}
                            items={currentItems}
                            selectedItemId={selectedItem?.id || null}
                            onItemClick={handleItemClick}
                        />
                        <UniverseOverlay
                            theme={activeUniverse}
                            onExit={handleExitUniverse}
                            onSwitchUniverse={handleSwitchUniverse}
                        />
                        <UniverseSelector
                            currentTheme={activeUniverse}
                            onSwitch={handleSwitchUniverse}
                        />
                        <CellDetailPanel
                            item={selectedItem}
                            onClose={() => setSelectedItem(null)}
                            accentColor={activeUniverse.accentColor}
                        />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── Warp Transitions ── */}
            <AnimatePresence>
                {transition === 'warp-in' && pendingUniverse && (
                    <WarpTransition
                        key="warp-in"
                        color={pendingUniverse.portalColor}
                        direction="in"
                        onComplete={handleWarpInComplete}
                    />
                )}
                {transition === 'warp-out' && activeUniverse && (
                    <WarpTransition
                        key="warp-out"
                        color={activeUniverse.portalColor}
                        direction="out"
                        onComplete={handleWarpOutComplete}
                    />
                )}
            </AnimatePresence>

            {/* ── Global AI HUD — Only in Universe ── */}
            {viewMode === 'universe' && <ObserverHUD />}
        </div>
    );
};

export default App;
