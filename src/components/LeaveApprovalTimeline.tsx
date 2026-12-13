import React from 'react';
import { IonIcon } from '@ionic/react';
import {
  checkmarkCircleOutline,
  closeCircleOutline,
  informationCircleOutline,
  timeOutline,
} from 'ionicons/icons';
import {
  ApprovalStepTone,
  buildLeaveApprovalSteps,
  LeaveApprovalSource,
} from '../domain/leaveApproval';

interface LeaveApprovalTimelineProps {
  source: LeaveApprovalSource;
  compact?: boolean;
}

const STEP_STYLE: Record<
  ApprovalStepTone,
  { icon: string; color: string; bg: string; border: string }
> = {
  approved: {
    icon: checkmarkCircleOutline,
    color: '#15803D',
    bg: '#F0FDF4',
    border: '#BBF7D0',
  },
  rejected: {
    icon: closeCircleOutline,
    color: '#DC2626',
    bg: '#FEF2F2',
    border: '#FECACA',
  },
  skipped: {
    icon: informationCircleOutline,
    color: '#475569',
    bg: '#F8FAFC',
    border: '#E2E8F0',
  },
  in_progress: {
    icon: timeOutline,
    color: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#BFDBFE',
  },
  pending: {
    icon: timeOutline,
    color: '#B45309',
    bg: '#FFFBEB',
    border: '#FDE68A',
  },
};

/**
 * Renders the 3-level approval timeline (`Asisten Manajer -> Manajer -> SDM`) with notes.
 */
export const LeaveApprovalTimeline: React.FC<LeaveApprovalTimelineProps> = ({
  source,
  compact = false,
}) => {
  const steps = buildLeaveApprovalSteps(source);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '6px' : '8px' }}>
      {steps.map((step) => {
        const theme = STEP_STYLE[step.tone];
        return (
          <div
            key={step.level}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '9px',
              padding: compact ? '8px 10px' : '10px 12px',
              borderRadius: '10px',
              background: theme.bg,
              border: `1px solid ${theme.border}`,
            }}
          >
            <IonIcon
              icon={theme.icon}
              style={{
                fontSize: compact ? '16px' : '18px',
                color: theme.color,
                flexShrink: 0,
                marginTop: '1px',
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: compact ? '11px' : '11.5px',
                  fontWeight: 700,
                  color: '#334155',
                }}
              >
                {step.title}
              </div>
              <div
                style={{
                  fontSize: compact ? '11.5px' : '12.5px',
                  fontWeight: 600,
                  color: theme.color,
                  marginTop: '2px',
                  lineHeight: 1.35,
                }}
              >
                {step.text}
              </div>
              {step.note && (
                <div
                  style={{
                    marginTop: '4px',
                    padding: '4px 8px',
                    borderRadius: '6px',
                    background: 'rgba(255,255,255,0.75)',
                    fontSize: '11.5px',
                    color: '#475569',
                  }}
                >
                  Catatan: {step.note}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface LeaveApprovalMiniStepperProps {
  source: LeaveApprovalSource;
  summaryText?: string | null;
}

/**
 * Renders an always-visible 3-step approval status bar (`Asmen -> Manajer -> SDM`) with inline notes.
 */
export const LeaveApprovalMiniStepper: React.FC<LeaveApprovalMiniStepperProps> = ({
  source,
  summaryText,
}) => {
  const steps = buildLeaveApprovalSteps(source);
  const notes = steps.filter((s) => Boolean(s.note));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '6px',
        }}
      >
        {steps.map((step) => {
          const theme = STEP_STYLE[step.tone];
          return (
            <div
              key={step.level}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 7px',
                borderRadius: '8px',
                background: theme.bg,
                border: `1px solid ${theme.border}`,
                minWidth: 0,
              }}
            >
              <IonIcon
                icon={theme.icon}
                style={{ fontSize: '14px', color: theme.color, flexShrink: 0 }}
              />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 700,
                    color: '#334155',
                    lineHeight: 1.15,
                  }}
                >
                  {step.shortLabel}
                </div>
                <div
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    color: theme.color,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {step.shortStatus}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {summaryText && (
        <div style={{ fontSize: '11.5px', color: '#475569', lineHeight: 1.35 }}>
          {summaryText}
        </div>
      )}

      {notes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {notes.map((step) => (
            <div
              key={`note-${step.level}`}
              style={{
                padding: '5px 8px',
                borderRadius: '7px',
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                fontSize: '11px',
                color: '#334155',
              }}
            >
              <strong>Catatan {step.shortLabel}:</strong> {step.note}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
