'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

/**
 * Spot Policies View Component
 *
 * Scaffolding UI for managing spot policies.
 * Full backend implementation coming in future iteration.
 */
export default function SpotPoliciesView() {
  return (
    <div className="space-y-6">
      <Alert>
        <AlertDescription>
          Policy management is coming soon. This feature allows you to define standard restrictions
          and premium experience features that can be applied to your spots.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Restrictions</CardTitle>
          <CardDescription>
            Common restrictions that can be applied to spots (e.g., &quot;No eating&quot;,
            &quot;Silent zone&quot;)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed border-input bg-muted/50 p-8 text-center">
            <p className="text-sm text-muted-foreground">Policy management feature coming soon</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Premium Experience Features</CardTitle>
          <CardDescription>
            Premium amenities and services (e.g., &quot;Free coffee&quot;, &quot;Noise-cancelling
            headphones&quot;)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed border-input bg-muted/50 p-8 text-center">
            <p className="text-sm text-muted-foreground">Policy management feature coming soon</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
