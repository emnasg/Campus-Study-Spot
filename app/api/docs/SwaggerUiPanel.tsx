'use client';

import SwaggerUI from 'swagger-ui-react';
import 'swagger-ui-react/swagger-ui.css';
import { openApiSpec } from '@/lib/openapi/spec';

export function SwaggerUiPanel() {
  return (
    <SwaggerUI
      spec={openApiSpec}
      docExpansion="list"
      defaultModelsExpandDepth={1}
      displayRequestDuration
      filter
    />
  );
}
