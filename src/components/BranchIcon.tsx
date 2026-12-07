import React from 'react';
import {
  Terminal,
  Cpu,
  Zap,
  Database,
  Wrench,
  Landmark,
  Flame,
  Star,
  Bug,
  GitBranch,
  Bot,
  Brain,
  Radio,
  Plug,
  HardDrive,
  AlertCircle,
  Lock,
  Gauge,
  Building2,
  Compass,
  Coffee,
  MessageSquareWarning,
  ShieldOff,
  Sparkles,
} from 'lucide-react';

export const BranchIcon: React.FC<{ name?: string; className?: string }> = ({
  name = 'message',
  className = 'w-4 h-4',
}) => {
  switch (name) {
    case 'terminal':
      return <Terminal className={className} strokeWidth={2.5} />;
    case 'cpu':
      return <Cpu className={className} strokeWidth={2.5} />;
    case 'zap':
      return <Zap className={className} strokeWidth={2.5} />;
    case 'database':
      return <Database className={className} strokeWidth={2.5} />;
    case 'wrench':
      return <Wrench className={className} strokeWidth={2.5} />;
    case 'building':
      return <Landmark className={className} strokeWidth={2.5} />;
    case 'message':
    default:
      return <Flame className={className} strokeWidth={2.5} />;
  }
};

export const StickerIcon: React.FC<{ id: string; className?: string }> = ({
  id,
  className = 'w-4 h-4',
}) => {
  switch (id) {
    case 'cse-bug':
      return <Bug className={className} strokeWidth={2.5} />;
    case 'cse-git':
      return <GitBranch className={className} strokeWidth={2.5} />;
    case 'cse-hacker':
      return <Terminal className={className} strokeWidth={2.5} />;
    case 'aiml-robot':
      return <Bot className={className} strokeWidth={2.5} />;
    case 'aiml-fire':
      return <Flame className={className} strokeWidth={2.5} />;
    case 'aiml-brain':
      return <Brain className={className} strokeWidth={2.5} />;
    case 'ece-star':
      return <Zap className={className} strokeWidth={2.5} />;
    case 'ece-smoke':
      return <Flame className={className} strokeWidth={2.5} />;
    case 'ece-wave':
      return <Radio className={className} strokeWidth={2.5} />;
    case 'ece-circuit':
      return <Plug className={className} strokeWidth={2.5} />;
    case 'ise-disk':
      return <HardDrive className={className} strokeWidth={2.5} />;
    case 'ise-null':
      return <AlertCircle className={className} strokeWidth={2.5} />;
    case 'ise-lock':
      return <Lock className={className} strokeWidth={2.5} />;
    case 'mech-wrench':
      return <Wrench className={className} strokeWidth={2.5} />;
    case 'mech-gear':
      return <Gauge className={className} strokeWidth={2.5} />;
    case 'mech-race':
      return <Zap className={className} strokeWidth={2.5} />;
    case 'civil-hard-hat':
      return <Building2 className={className} strokeWidth={2.5} />;
    case 'civil-concrete':
      return <Landmark className={className} strokeWidth={2.5} />;
    case 'civil-angle':
      return <Compass className={className} strokeWidth={2.5} />;
    case 'campus-popcorn':
      return <Flame className={className} strokeWidth={2.5} />;
    case 'campus-tea':
      return <Coffee className={className} strokeWidth={2.5} />;
    case 'campus-snitch':
      return <ShieldOff className={className} strokeWidth={2.5} />;
    case 'cse-star':
    case 'aiml-star':
    case 'ise-star':
    case 'mech-star':
    case 'civil-star':
    case 'campus-star':
      return <Star className={className} strokeWidth={2.5} />;
    default:
      return id.includes('campus') ? (
        <MessageSquareWarning className={className} strokeWidth={2.5} />
      ) : (
        <Sparkles className={className} strokeWidth={2.5} />
      );
  }
};
