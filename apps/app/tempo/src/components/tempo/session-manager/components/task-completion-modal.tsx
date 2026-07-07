import { Component, Show, createSignal } from 'solid-js';
import { Portal } from 'solid-js/web';
import { Clock, CheckCircle } from 'phosphor-solid';
import { Button } from '../../ui/button';
import { Card, CardContent } from '../../ui/card';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { tempoDesign } from '../../theme/tempo-design';

interface TaskCompletionModalProps {
  isOpen: boolean;
  taskName: string;
  onConfirm: (minutesSpent: number) => void;
  onCancel?: () => void;
}

export const TaskCompletionModal: Component<TaskCompletionModalProps> = (props) => {
  const [hours, setHours] = createSignal(0);
  const [minutes, setMinutes] = createSignal(0);

  const totalMinutes = () => hours() * 60 + minutes();
  const isValid = () => totalMinutes() > 0;

  const handleConfirm = () => {
    if (isValid()) {
      props.onConfirm(totalMinutes());
    }
  };

  const handleSkipTime = () => {
    props.onConfirm(0);
  };

  const handleCancel = () => {
    props.onCancel?.();
  };

  return (
    <Show when={props.isOpen}>
      <Portal>
        {/* Backdrop */}
        <div
          style={{
            position: 'fixed',
            inset: '0',
            background: 'rgba(0, 0, 0, 0.75)',
            'backdrop-filter': 'blur(8px)',
            '-webkit-backdrop-filter': 'blur(8px)',
            'z-index': 9999,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            animation: 'fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Modal wrapper */}
          <div
            style={{
              width: '100%',
              'max-width': '440px',
              margin: '0 24px',
              animation: 'modalSlideIn 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Card container - reserves space for icon overflow */}
            <div
              style={{
                position: 'relative',
                'margin-top': '32px',
                'margin-right': '32px',
              }}
            >
              {/* Icon - positioned outside and above the card */}
              <div
                style={{
                  position: 'absolute',
                  top: '-28px',
                  right: '-28px',
                  'z-index': 10,
                  width: '56px',
                  height: '56px',
                  'border-radius': tempoDesign.radius.full,
                  background: `linear-gradient(135deg, ${tempoDesign.colors.frog} 0%, #00D084 100%)`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  'box-shadow': `0 8px 24px ${tempoDesign.colors.frog}40`,
                }}
              >
                <CheckCircle size={28} weight="fill" color="white" />
              </div>

              <Card
                style={{
                  border: `2px solid ${tempoDesign.colors.primary}40`,
                  'box-shadow': `0 20px 60px rgba(0, 0, 0, 0.5), 0 0 0 1px ${tempoDesign.colors.primary}20`,
                  position: 'relative',
                  background: tempoDesign.colors.card,
                }}
              >
                {/* Decorative bar at top */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '4px',
                    background: `linear-gradient(135deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.primaryHover} 100%)`,
                    'z-index': 1,
                  }}
                />

                <CardContent
                  style={{
                    padding: '32px',
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'text-align': 'center',
                  }}
                >
                  {/* Title */}
                  <h2
                    style={{
                      margin: '8px 0 8px 0',
                      'font-size': tempoDesign.typography.sizes.xl,
                      'font-weight': tempoDesign.typography.weights.bold,
                      color: tempoDesign.colors.foreground,
                      'line-height': tempoDesign.typography.lineHeights.tight,
                    }}
                  >
                    Task Complete!
                  </h2>

                  {/* Task name */}
                  <p
                    style={{
                      margin: '0 0 8px 0',
                      'font-size': tempoDesign.typography.sizes.sm,
                      color: tempoDesign.colors.mutedForeground,
                      'max-width': '320px',
                    }}
                  >
                    {props.taskName}
                  </p>

                  {/* Time question */}
                  <p
                    style={{
                      margin: '0 0 20px 0',
                      'font-size': tempoDesign.typography.sizes.base,
                      color: tempoDesign.colors.foreground,
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                    }}
                  >
                    <Clock size={18} color={tempoDesign.colors.primary} />
                    How long did this take?
                  </p>

                  {/* Time entry - Hours and Minutes */}
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      'justify-content': 'center',
                      gap: '24px',
                      'margin-bottom': '16px',
                      padding: '16px 24px',
                      'border-radius': tempoDesign.radius.md,
                      background: tempoDesign.colors.secondary,
                      border: `1px solid ${tempoDesign.colors.border}`,
                    }}
                  >
                    <NeoNumberInput
                      value={hours()}
                      onChange={setHours}
                      min={0}
                      max={8}
                      step={1}
                      width="50px"
                      suffix="hr"
                      aria-label="Hours spent"
                    />
                    <NeoNumberInput
                      value={minutes()}
                      onChange={setMinutes}
                      min={0}
                      max={59}
                      step={5}
                      width="50px"
                      suffix="min"
                      aria-label="Minutes spent"
                    />
                  </div>

                  {/* Validation hint */}
                  <Show when={!isValid()}>
                    <p
                      style={{
                        margin: '0 0 8px 0',
                        'font-size': tempoDesign.typography.sizes.xs,
                        color: tempoDesign.colors.mutedForeground,
                      }}
                    >
                      Enter time spent or skip
                    </p>
                  </Show>

                  {/* Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      gap: '12px',
                      width: '100%',
                      'margin-top': '8px',
                    }}
                  >
                    <Button
                      variant="outline"
                      onClick={handleCancel}
                      style={{
                        flex: 1,
                        height: '48px',
                        'font-size': tempoDesign.typography.sizes.base,
                        'font-weight': tempoDesign.typography.weights.medium,
                        'border-width': '2px',
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleSkipTime()}
                      style={{
                        flex: 1,
                        height: '48px',
                        'font-size': tempoDesign.typography.sizes.base,
                        'font-weight': tempoDesign.typography.weights.medium,
                        'border-width': '2px',
                      }}
                    >
                      Skip Time
                    </Button>
                    <Button
                      onClick={() => handleConfirm()}
                      disabled={!isValid()}
                      style={{
                        flex: 1.5,
                        height: '48px',
                        'font-size': tempoDesign.typography.sizes.base,
                        'font-weight': tempoDesign.typography.weights.semibold,
                        background: `linear-gradient(135deg, ${tempoDesign.colors.primary} 0%, ${tempoDesign.colors.primaryHover} 100%)`,
                        border: 'none',
                        opacity: isValid() ? 1 : 0.5,
                        cursor: isValid() ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Confirm
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Keyframe animations */}
        <style>{`
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          
          @keyframes modalSlideIn {
            from {
              opacity: 0;
              transform: translateY(-40px) scale(0.9);
            }
            to {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }
        `}</style>
      </Portal>
    </Show>
  );
};
