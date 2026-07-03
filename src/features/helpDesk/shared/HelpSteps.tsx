'use client';

import { Button } from '@heroui/react';
import { Stepper } from '@heroui-pro/react';
import {
  Children,
  isValidElement,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

import './helpSteps.css';

export type HelpStepProps = {
  children: ReactNode;
  description: string;
  title: string;
};

export function HelpStep(_props: HelpStepProps) {
  return null;
}

type HelpStepsProps = {
  children: ReactNode;
};

function collectHelpSteps(children: ReactNode): HelpStepProps[] {
  const steps: HelpStepProps[] = [];

  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === HelpStep) {
      steps.push((child as ReactElement<HelpStepProps>).props);
    }
  });

  return steps;
}

export function HelpSteps({ children }: HelpStepsProps) {
  const steps = useMemo(() => collectHelpSteps(children), [children]);
  const [currentStep, setCurrentStep] = useState(0);
  const lastStepIndex = Math.max(steps.length - 1, 0);
  const safeStep = Math.min(currentStep, lastStepIndex);
  const activeStep = steps[safeStep];

  if (!activeStep) {
    return null;
  }

  return (
    <div className="help-guide flex flex-col gap-8">
      <Stepper
        aria-label="Шаги инструкции"
        className="help-guide__stepper w-full min-w-0"
        currentStep={safeStep}
        orientation="horizontal"
        size="md"
        onStepChange={setCurrentStep}
      >
        {steps.map((step) => (
          <Stepper.Step key={step.title}>
            <Stepper.Indicator />
            <Stepper.Content>
              <Stepper.Title>{step.title}</Stepper.Title>
              <Stepper.Description>{step.description}</Stepper.Description>
            </Stepper.Content>
            <Stepper.Separator />
          </Stepper.Step>
        ))}
      </Stepper>

      <div className="help-guide__panel flex flex-col gap-4">
        <div className="text-muted flex flex-col gap-3 text-sm leading-relaxed">{activeStep.children}</div>
      </div>

      <nav
        aria-label="Навигация по шагам"
        className="help-guide__nav border-separator flex items-center justify-between gap-4 border-t pt-6"
      >
        <Button
          isDisabled={safeStep === 0}
          size="sm"
          variant="outline"
          onPress={() => setCurrentStep((step) => Math.max(0, step - 1))}
        >
          Назад
        </Button>
        <p className="text-muted text-sm tabular-nums">
          Шаг {safeStep + 1} из {steps.length}
        </p>
        <Button
          isDisabled={safeStep >= lastStepIndex}
          size="sm"
          variant="primary"
          onPress={() => setCurrentStep((step) => Math.min(lastStepIndex, step + 1))}
        >
          Далее
        </Button>
      </nav>
    </div>
  );
}
