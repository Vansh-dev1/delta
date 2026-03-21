import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useCivRescue } from "@/components/civrescue/CivRescueProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { incidentTypeOptions, reportIncidentSchema, ReportIncidentValues } from "@/lib/civrescue";

export default function ReportIncidentPage() {
  const { createIncident } = useCivRescue();
  const form = useForm<ReportIncidentValues>({
    resolver: zodResolver(reportIncidentSchema),
    defaultValues: {
      emergencyType: "Flood",
      location: "",
      description: "",
      affectedEstimate: 0,
      reporterPhone: "",
    },
  });

  const onSubmit = (values: ReportIncidentValues) => {
    createIncident.mutate(values, {
      onSuccess: () =>
        form.reset({
          emergencyType: values.emergencyType,
          location: "",
          description: "",
          affectedEstimate: 0,
          reporterPhone: "",
        }),
      onError: (error) => {
        toast({
          variant: "destructive",
          title: "Failed to submit incident",
          description: error instanceof Error ? error.message : "Please try again.",
        });
      },
    });
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="text-xl">Report Emergency Incident</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                control={form.control}
                name="emergencyType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Emergency type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {incidentTypeOptions.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Near Civil Hospital, Ahmedabad" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl><Textarea {...field} rows={5} /></FormControl>
                    <FormDescription>Include current impact, hazards, and immediate support needed.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="affectedEstimate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>People affected</FormLabel>
                      <FormControl><Input {...field} type="number" min={0} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reporterPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reporter phone number</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. +91 98765 43210" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button type="submit" disabled={createIncident.isPending}>
                {createIncident.isPending ? "Analyzing & Publishing..." : "Publish Incident"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="text-xl">AI Triage</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            After submission, the backend automatically scores severity from 1 to 5 and suggests a rescue action.
          </p>
          <ul className="space-y-2">
            <li>• Score 1–2 → Low</li>
            <li>• Score 3 → Medium</li>
            <li>• Score 4 → High</li>
            <li>• Score 5 → Critical</li>
          </ul>
          <p>Incidents are saved with both AI output and your report details.</p>
        </CardContent>
      </Card>
    </div>
  );
}
