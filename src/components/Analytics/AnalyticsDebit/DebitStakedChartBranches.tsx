'use client';

import React from 'react';
import { Card } from '@heroui/react';
import { RadialChart } from '@/components/Analytics/RadialChart';

export function DebitStakedChartBranches() {
  return (
    <Card className="flex flex-col grayscale opacity-45">
      <Card.Header className="items-center pb-0">
        <Card.Title>Структура дебиторской задолженности по филиалам</Card.Title>
      </Card.Header>
      <Card.Content className="flex-1 pb-0">
        <RadialChart chartData={[]} chartConfig={{}} />
      </Card.Content>
    </Card>
  );
}
