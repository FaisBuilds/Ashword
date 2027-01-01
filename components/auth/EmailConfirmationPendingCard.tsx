import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function EmailConfirmationPendingCard({ email }: { email: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Check your email</CardTitle>
        <CardDescription>
          We sent a confirmation link to <strong>{email}</strong>. Click it
          to continue.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        Didn&apos;t get it? Check spam, or wait a minute and try again.
      </CardContent>
    </Card>
  );
}
