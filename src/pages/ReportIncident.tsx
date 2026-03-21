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
import {
  calculatePriorityScore,
  gujaratDistricts,
  incidentTypeOptions,
  reportIncidentSchema,
  ReportIncidentValues,
  severityLabel,
} from "@/lib/civrescue";

export default function ReportIncidentPage() {
  const { createIncident } = useCivRescue();
  const form = useForm<ReportIncidentValues>({
    resolver: zodResolver(reportIncidentSchema),
    defaultValues: {
      title: "",
      incidentType: "Flood",
      severity: "medium",
      district: "Ahmedabad",
      affectedEstimate: 0,
      reporterName: "",
      reporterPhone: "",
      description: "",
      triageNotes: "",
    },
  });

  const severity = form.watch("severity");
  const affectedEstimate = Number(form.watch("affectedEstimate") || 0);
  const score = calculatePriorityScore({ severity, affectedEstimate });

  const onSubmit = (values: ReportIncidentValues) => {
    createIncident.mutate(values, {
      onSuccess: () => form.reset({ ...values, title: "", description: "", triageNotes: "" }),
    });
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="text-xl">Validated Incident Triage Intake</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Incident title</FormLabel>
                    <FormControl><Input {...field} placeholder="e.g. Flash flooding near district hospital" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  control={form.control}
                  name="incidentType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {incidentTypeOptions.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="severity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Severity</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {Object.entries(severityLabel).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="district"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>District</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          {gujaratDistricts.map((district) => <SelectItem key={district} value={district}>{district}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  control={form.control}
                  name="affectedEstimate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Affected estimate</FormLabel>
                      <FormControl><Input {...field} type="number" min={0} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reporterName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reporter</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reporterPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Situation details</FormLabel>
                    <FormControl><Textarea {...field} rows={5} /></FormControl>
                    <FormDescription>Include current impact, blockers, and immediate needs.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="triageNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Triage notes</FormLabel>
                    <FormControl><Textarea {...field} rows={3} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" disabled={createIncident.isPending}>Publish Incident</Button>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="text-xl">Triage Scoring</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/20 p-4">
            <p className="text-xs text-muted-foreground">Current estimated priority</p>
            <p className="mt-2 text-4xl font-bold text-primary">{score}</p>
            <p className="text-xs text-muted-foreground">Score is auto-derived from severity and affected population.</p>
          </div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>• 80+ = Immediate dispatch and district escalation</li>
            <li>• 60–79 = High priority field response</li>
            <li>• 40–59 = Scheduled tactical response</li>
            <li>• Below 40 = Monitor and validate updates</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
