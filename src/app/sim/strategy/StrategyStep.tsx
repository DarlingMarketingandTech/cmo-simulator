'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, type ChangeEvent } from 'react';
import { useSimulation } from '@/hooks/useSimulation';
import { useSimulationTracking } from '@/hooks/useAnalytics';
import { recordSimulationEvent } from '@/lib/simulationTelemetry';
import type { LucideIcon } from 'lucide-react';
import {
  Check,
  Megaphone,
  Target,
  Users,
} from 'lucide-react';

import {
  STRATEGY_AUDIENCE_PRESETS,
  STRATEGY_CHANNEL_OPTIONS,
  STRATEGY_POSITIONING_PRESETS,
} from '@/lib/config/strategySessionOptions';
import { buildStrategySummaryLine } from '@/lib/playSteps';
import { ImmersiveLayout } from '@/components/simulation/ImmersiveLayout';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/button';
import { SelectableOption, selectableOptionSurfaceClass } from '@/components/ui/SelectableOption';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { InfoTooltip } from '@/components/ui/InfoTooltip';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

type StrategyFormData = {
  targetAudience: string;
  brandPositioning: string;
  primaryChannels: string[];
  customAudience: string;
  customPositioning: string;
};

export function StrategyStep({
  stayOnPlay = false,
  screen,
  onScreenChange,
}: {
  stayOnPlay?: boolean;
  screen?: 1 | 2 | 3;
  onScreenChange?: (screen: 1 | 2 | 3) => void;
} = {}) {
  const router = useRouter();
  const { context, setStrategy, completeStrategySession, startSimulation, send } = useSimulation();
  const { trackMilestone } = useSimulationTracking();
  const { guidedDemo, targetAudience, brandPositioning, primaryChannels } = context.strategy;

  const [formData, setFormData] = useState<StrategyFormData>({
    targetAudience: targetAudience || '',
    brandPositioning: brandPositioning || '',
    primaryChannels: primaryChannels || [],
    customAudience: '',
    customPositioning: '',
  });
  const [internalStep, setInternalStep] = useState<1 | 2 | 3>(1);
  const mobileStep = screen ?? internalStep;
  const setMobileStep = (next: 1 | 2 | 3) => {
    setInternalStep(next);
    onScreenChange?.(next);
  };
  const [channelDetailsId, setChannelDetailsId] = useState<string | null>(null);

  const selectedChannel = channelDetailsId ? STRATEGY_CHANNEL_OPTIONS.find((c) => c.id === channelDetailsId) ?? null : null;

  const handleChannelToggle = (channelId: string) => {
    const nextChannels = formData.primaryChannels.includes(channelId)
      ? formData.primaryChannels.filter((id) => id !== channelId)
      : [...formData.primaryChannels, channelId];

    setFormData((current) => ({ ...current, primaryChannels: nextChannels }));
    setStrategy({ primaryChannels: nextChannels });
  };

  const handleAudienceSelect = (audience: string) => {
    setFormData((current) => ({ ...current, targetAudience: audience }));
    setStrategy({ targetAudience: audience });
  };

  const handlePositioningSelect = (positioning: string) => {
    setFormData((current) => ({ ...current, brandPositioning: positioning }));
    setStrategy({ brandPositioning: positioning });
  };

  const handleCustomAudience = () => {
    if (formData.customAudience.trim()) {
      handleAudienceSelect(formData.customAudience.trim());
      setFormData((current) => ({ ...current, customAudience: '' }));
    }
  };

  const handleCustomPositioning = () => {
    if (formData.customPositioning.trim()) {
      handlePositioningSelect(formData.customPositioning.trim());
      setFormData((current) => ({ ...current, customPositioning: '' }));
    }
  };

  useEffect(() => {
    trackMilestone('strategy_step_view', mobileStep, { step: mobileStep });
  }, [mobileStep, trackMilestone]);

  useEffect(() => {
    const guidedDemoReady =
      guidedDemo && targetAudience && brandPositioning && (primaryChannels?.length || 0) > 0;

    if (guidedDemoReady) {
      void recordSimulationEvent({
        runId: context.simulationId ?? '',
        eventType: 'guided_demo_transitioned',
        phase: 'strategy',
        payload: {
          targetAudience,
          brandPositioning,
          primaryChannels,
        },
      });
      startSimulation();
      completeStrategySession();
      if (stayOnPlay) {
        send({ type: 'SET_PLAY_STEP', playStep: 'q1-plan' });
        return;
      }
      router.replace('/sim/q1');
    }
  }, [brandPositioning, completeStrategySession, context.simulationId, guidedDemo, primaryChannels, router, send, startSimulation, stayOnPlay, targetAudience]);

  return (
    <ImmersiveLayout
      title="Set your strategy"
      subtitle="Choose who you are selling to, how you want to position your brand, and which channels you will focus on."
      quarter="Strategy Session"
      hideHeader={stayOnPlay}
    >
      <div className="max-w-5xl mx-auto space-y-10 pb-20">
        {/* Strategy Controls */}
        {!stayOnPlay ? <GlassCard className="border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f8fafc_55%,#f1f5f9_100%)]">
          <div className="p-6 md:p-8">
            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-slate-700">
                  Strategy setup
                </div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-950 md:text-xl">
                  Set your strategy before Q1 starts
                </h2>
                <p className="max-w-2xl text-sm leading-6 text-slate-700">
                  Your choices here shape which tactics fit best, how your plan scores, and what happens each quarter.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-600">What unlocks next</div>
                  <div className="mt-2 text-sm font-semibold text-slate-950">Q1 planning</div>
                  <div className="mt-1 text-sm leading-6 text-slate-700">
                    Q1 opens once you set your audience, positioning, and starting channels.
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-600">Required inputs</div>
                  <div className="mt-2 text-sm font-semibold text-slate-950">Audience · positioning · channels</div>
                  <div className="mt-1 text-sm leading-6 text-slate-700">
                    Each choice guides your quarter results and mentor feedback across Q1–Q4.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </GlassCard> : null}

        <p className="text-sm text-[#6b6b6b]" data-testid="strategy-setup-summary">
          {buildStrategySummaryLine(context)}
        </p>

        <div className={stayOnPlay ? "" : "rounded-2xl border border-slate-200 bg-white p-4"}>
          <div className={stayOnPlay ? "flex items-center justify-between text-sm text-[#6b6b6b]" : "flex items-center justify-between text-xs font-semibold uppercase tracking-[0.2em] text-slate-500"}>
            <span>{mobileStep === 1 ? 'Target Audience' : mobileStep === 2 ? 'Brand Positioning' : 'Primary Channels'}</span>
            <span className={stayOnPlay ? "font-mono tabular-nums text-[#0a0a0a]" : ""}>{mobileStep} of 3</span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((s) => {
              const stepUnlocked =
                s === 1
                || (s === 2 && Boolean(formData.targetAudience.trim()))
                || (s === 3 && Boolean(formData.targetAudience.trim()) && Boolean(formData.brandPositioning.trim()));
              return (
                <button
                  key={s}
                  type="button"
                  disabled={!stepUnlocked}
                  onClick={() => setMobileStep(s as 1 | 2 | 3)}
                  className={cn(
                    'rounded-xl border px-2 py-2 text-xs font-semibold transition-colors',
                    mobileStep === s
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : stepUnlocked
                        ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-900'
                        : 'border-transparent bg-[#f2f4f7] text-[#6b6b6b] cursor-not-allowed',
                  )}
                >
                  {s === 1 ? 'Audience' : s === 2 ? 'Positioning' : 'Channels'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Target Audience */}
          <GlassCard className={cn("h-full", mobileStep !== 1 && 'hidden', stayOnPlay && "border-0 bg-transparent p-0 shadow-none")}>
            <div className={stayOnPlay ? "space-y-6" : "p-6 space-y-6"}>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-slate-950">
                  <Users className="h-6 w-6 text-primary" />
                  <h3 className="text-xl font-semibold">Target Audience</h3>
                  <InfoTooltip iconOnly content="Your audience focus informs tactic selection, market response, and how efficiently different channels convert." />
                </div>
                <p className="text-slate-600 text-sm">
                  Who is your primary customer segment?
                </p>
              </div>

              <div className="grid gap-3">
                {STRATEGY_AUDIENCE_PRESETS.map((audience) => (
                  <SelectableOption
                    key={audience}
                    selected={formData.targetAudience === audience}
                    onClick={() => handleAudienceSelect(audience)}
                  >
                    <span className="text-sm font-medium">{audience}</span>
                  </SelectableOption>
                ))}
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-200">
                <Label htmlFor="custom-audience" className="text-slate-900 font-semibold">Custom Audience</Label>
                <div className="flex gap-2">
                  <Input
                    id="custom-audience"
                    placeholder="Define your own..."
                    className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
                    value={formData.customAudience}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setFormData((current) => ({ ...current, customAudience: e.target.value }))
                    }
                  />
                  <Button 
                    onClick={handleCustomAudience} 
                    disabled={!formData.customAudience.trim()}
                    className="bg-slate-900 hover:bg-slate-800 text-white"
                  >
                    Add
                  </Button>
                </div>
              </div>

              {formData.targetAudience && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-slate-50 rounded-xl border border-slate-200"
                >
                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Selected Focus</p>
                  <p className="text-slate-950 font-semibold text-lg">{formData.targetAudience}</p>
                </motion.div>
              )}
            </div>
          </GlassCard>

          {/* Brand Positioning */}
          <GlassCard className={cn("h-full", mobileStep !== 2 && 'hidden', stayOnPlay && "border-0 bg-transparent p-0 shadow-none")}>
            <div className={stayOnPlay ? "space-y-6" : "p-6 space-y-6"}>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-slate-950">
                  <Target className="h-6 w-6 text-primary" />
                  <h3 className="text-xl font-semibold">Brand Positioning</h3>
                  <InfoTooltip iconOnly content="Positioning frames your market stance and influences how brand and demand investments are interpreted later in the simulation." />
                </div>
                <p className="text-slate-600 text-sm">
                  How do you want customers to see your brand?
                </p>
              </div>

              <div className="grid gap-3">
                {STRATEGY_POSITIONING_PRESETS.map((positioning) => (
                  <SelectableOption
                    key={positioning}
                    selected={formData.brandPositioning === positioning}
                    onClick={() => handlePositioningSelect(positioning)}
                  >
                    <span className="text-sm font-medium">{positioning}</span>
                  </SelectableOption>
                ))}
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-200">
                <Label htmlFor="custom-positioning" className="text-slate-900 font-semibold">Custom Positioning</Label>
                <div className="flex gap-2">
                  <Input
                    id="custom-positioning"
                    placeholder="Define your own..."
                    className="bg-white border-slate-200 text-slate-900 placeholder:text-slate-400"
                    value={formData.customPositioning}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                      setFormData((current) => ({ ...current, customPositioning: e.target.value }))
                    }
                  />
                  <Button 
                    onClick={handleCustomPositioning} 
                    disabled={!formData.customPositioning.trim()}
                    className="bg-slate-900 hover:bg-slate-800 text-white"
                  >
                    Add
                  </Button>
                </div>
              </div>

              {formData.brandPositioning && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-slate-50 rounded-xl border border-slate-200"
                >
                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-1">Market Stance</p>
                  <p className="text-slate-950 font-semibold text-lg">{formData.brandPositioning}</p>
                </motion.div>
              )}
            </div>
          </GlassCard>
        </div>

        {/* Primary Channels */}
        <GlassCard className={cn(mobileStep !== 3 && 'hidden', stayOnPlay && "border-0 bg-transparent p-0 shadow-none")}>
          <div className={stayOnPlay ? "space-y-6" : "p-5 sm:p-8 space-y-6 sm:space-y-8"}>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-slate-950">
                <Megaphone className="h-6 w-6 text-primary" />
                <h3 className="text-xl font-semibold">Primary Marketing Channels</h3>
                <InfoTooltip iconOnly content="These are the operating lanes you expect to emphasize first. They provide the starting logic for tactical planning in Q1." />
              </div>
              <p className="text-slate-600 text-sm">
                Pick at least 1 channel to focus on for Q1.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
              {STRATEGY_CHANNEL_OPTIONS.map((channel) => {
                const selected = formData.primaryChannels.includes(channel.id);
                return (
                  <div
                    key={channel.id}
                    className={cn(
                      'flex h-auto flex-col items-stretch justify-between gap-3 rounded-xl p-3.5 sm:p-4 text-left transition-colors',
                      selectableOptionSurfaceClass({ selected }),
                    )}
                  >
                    <button
                      type="button"
                      className={cn(
                        'flex flex-col items-start gap-2.5 rounded-md border-0 bg-transparent p-0 text-left outline-none',
                        'focus-visible:ring-2 focus-visible:ring-[#1d5fbf] focus-visible:ring-offset-2',
                        selected ? 'text-white' : 'text-[#0a0a0a]',
                      )}
                      onClick={() => handleChannelToggle(channel.id)}
                      aria-pressed={selected}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <ChannelIcon icon={channel.icon} selected={selected} />
                        {selected ? <Check className="h-4 w-4 shrink-0 text-white" aria-hidden /> : null}
                      </div>
                      <div className="min-w-0 w-full">
                        <div className="break-words text-xs font-bold uppercase tracking-wide leading-4">
                          {channel.name}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      className={cn(
                        'inline-flex w-fit items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium',
                        selected
                          ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
                          : 'border-[#e6e6e6] bg-[#f2f4f7] text-[#0a0a0a] hover:border-[#0a0a0a]',
                      )}
                      onClick={() => setChannelDetailsId(channel.id)}
                    >
                      Learn more
                    </button>
                  </div>
                );
              })}
            </div>

            {formData.primaryChannels.length > 0 && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-6 p-6 bg-slate-50 rounded-2xl border border-slate-200"
              >
                <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-4">Selected channels</p>
                <div className="flex flex-wrap gap-3">
                  {formData.primaryChannels.map((channelId: string) => {
                    const channel = STRATEGY_CHANNEL_OPTIONS.find(c => c.id === channelId);
                    return (
                      <Badge key={channelId} variant="secondary" className="bg-white text-slate-700 border-slate-200 px-3 py-1 text-sm font-semibold">
                        {channel?.name}
                      </Badge>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </div>
        </GlassCard>

      </div>

      <Dialog open={Boolean(channelDetailsId)} onOpenChange={(open) => { if (!open) setChannelDetailsId(null); }}>
        <DialogContent className="max-w-xl border-slate-200 bg-white text-slate-950">
          {selectedChannel ? (
            <DialogHeader>
              <DialogTitle className="text-slate-950">{selectedChannel.name}</DialogTitle>
              <DialogDescription className="text-slate-600">
                What this channel means inside the simulator.
              </DialogDescription>
            </DialogHeader>
          ) : null}
          {selectedChannel ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                {selectedChannel.description}
              </div>
              <div className="text-xs text-slate-600">
                Tip: Pick at least 1 channel. This sets your starting focus for Q1.
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </ImmersiveLayout>
  );
}

export default StrategyStep;

function ChannelIcon({ icon: Icon, selected }: { icon: LucideIcon; selected: boolean }) {
  return (
    <div className={cn("rounded-xl border p-2.5", selected ? "border-white/10 bg-white/10" : "border-slate-200 bg-slate-50")}>
      <Icon className="h-5 w-5" />
    </div>
  );
}
