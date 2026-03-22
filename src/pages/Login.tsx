import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/use-toast";
import { useCivRescue } from "@/components/civrescue/CivRescueProvider";
import { gujaratDistricts } from "@/lib/civrescue";

export default function Login() {
  const navigate = useNavigate();
  const { createVolunteer } = useCivRescue();
  
  // Admin State
  const [passcode, setPasscode] = useState("");
  
  // Reporter State
  const [reporterPhone, setReporterPhone] = useState("");

  // Volunteer State
  const [vidName, setVidName] = useState("");
  const [vidPhone, setVidPhone] = useState("");
  const [vidDistrict, setVidDistrict] = useState("");
  const [vidSkills, setVidSkills] = useState("");
  const [isVolSignup, setIsVolSignup] = useState(false);
  const [volLoginPhone, setVolLoginPhone] = useState("");

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode === "admin123") {
      sessionStorage.setItem("adminSession", "true");
      toast({ title: "Authentication Successful", description: "Welcome to Command." });
      navigate("/");
    } else {
      toast({ variant: "destructive", title: "Access Denied", description: "Incorrect clearance code." });
    }
  };

  const handleReporterLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (reporterPhone.length < 8) {
      toast({ variant: "destructive", title: "Invalid", description: "Enter a valid communications number." });
      return;
    }
    sessionStorage.setItem("reporterSession", reporterPhone);
    toast({ title: "Session Verified", description: "You may now securely access the Operations Hub." });
    navigate("/");
  };

  const handleVolunteerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (volLoginPhone.length < 8) {
      toast({ variant: "destructive", title: "Invalid", description: "Enter a registered phone number." });
      return;
    }
    sessionStorage.setItem("reporterSession", volLoginPhone);
    toast({ title: "Authentication Successful", description: "Volunteer credentials verified." });
    navigate("/");
  };

  const handleVolunteerSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vidName || !vidPhone || !vidDistrict || !vidSkills) {
      toast({ variant: "destructive", title: "Missing Data", description: "Please fill out all registration fields." });
      return;
    }
    
    createVolunteer.mutate({
      full_name: vidName,
      phone: vidPhone,
      district: vidDistrict,
      skills: vidSkills.split(",").map(s => s.trim()).filter(Boolean)
    }, {
      onSuccess: () => {
        toast({ title: "Registration Successful", description: "You are now heavily registered in our volunteer dispatch forces!" });
        sessionStorage.setItem("reporterSession", vidPhone);
        setVidName(""); setVidPhone(""); setVidDistrict(""); setVidSkills("");
        navigate("/");
      },
      onError: (err) => {
         toast({ variant: "destructive", title: "Registration Error", description: String(err) });
      }
    });
  };

  return (
    <div className="min-h-screen py-10 flex flex-col items-center justify-center bg-background/50 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
      
      <Card className="w-full max-w-md bg-card/90 backdrop-blur-xl border-primary/20 shadow-2xl relative z-10">
        <CardHeader className="space-y-3 text-center pb-4">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-0 border border-primary/20">
            <span className="text-xl font-bold text-primary">C</span>
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">CivRescue Operations</CardTitle>
          <CardDescription>Select your authorization clearance</CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-6 pt-0">
          
          <Tabs defaultValue="admin" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-6 bg-background/50 border border-border/50">
              <TabsTrigger value="admin">Command</TabsTrigger>
              <TabsTrigger value="volunteer">Volunteer</TabsTrigger>
              <TabsTrigger value="reporter">Reporter</TabsTrigger>
            </TabsList>
            
            <TabsContent value="admin" className="space-y-4 outline-none">
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-2">
                  <Input type="password" placeholder="Command Passcode" value={passcode} onChange={(e) => setPasscode(e.target.value)} className="bg-background/50 border-border/50 text-center tracking-widest" autoFocus />
                  <p className="text-[10px] text-muted-foreground text-center">Use 'admin123' for command access demo</p>
                </div>
                <Button type="submit" className="w-full">Initialize Command Session</Button>
              </form>
            </TabsContent>

            <TabsContent value="volunteer" className="space-y-4 outline-none pt-2">
              {!isVolSignup ? (
                <form onSubmit={handleVolunteerLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Input type="tel" placeholder="Registered Phone Number" value={volLoginPhone} onChange={(e) => setVolLoginPhone(e.target.value)} className="bg-background/50 border-border/50 text-center tracking-widest" />
                  </div>
                  <Button type="submit" variant="secondary" className="w-full border border-primary/20 text-primary">Authenticate Identity</Button>
                  <p className="text-sm text-center text-muted-foreground pt-2">
                    Not deployed yet? <button type="button" onClick={() => setIsVolSignup(true)} className="text-primary hover:underline font-semibold">Sign Up Details</button>
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVolunteerSignup} className="space-y-4">
                  <div className="space-y-3">
                    <Input placeholder="Full Legal Name" value={vidName} onChange={(e) => setVidName(e.target.value)} className="bg-background/50 border-border/50 text-sm" />
                    <Input type="tel" placeholder="Contact Number" value={vidPhone} onChange={(e) => setVidPhone(e.target.value)} className="bg-background/50 border-border/50 text-sm" />
                    <Select value={vidDistrict} onValueChange={setVidDistrict}>
                      <SelectTrigger className="bg-background/50 border-border/50 text-sm"><SelectValue placeholder="Station District" /></SelectTrigger>
                      <SelectContent>
                        {gujaratDistricts.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input placeholder="Skills (e.g. Medical, Rescue, Diving)" value={vidSkills} onChange={(e) => setVidSkills(e.target.value)} className="bg-background/50 border-border/50 text-sm" />
                  </div>
                  <Button type="submit" variant="secondary" className="w-full border border-primary/20 text-primary">Submit Registration</Button>
                  <p className="text-sm text-center text-muted-foreground pt-1">
                    Already listed? <button type="button" onClick={() => setIsVolSignup(false)} className="text-primary hover:underline font-semibold">Sign In</button>
                  </p>
                </form>
              )}
            </TabsContent>

            <TabsContent value="reporter" className="space-y-4 outline-none pt-2">
              <form onSubmit={handleReporterLogin} className="space-y-4">
                <div className="space-y-2">
                  <Input type="tel" placeholder="Primary Contact Number" value={reporterPhone} onChange={(e) => setReporterPhone(e.target.value)} className="bg-background/50 border-border/50 text-center tracking-widest" />
                </div>
                <Button type="submit" variant="secondary" className="w-full">Authenticate Contact</Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="mt-8 pt-5 border-t border-border/40 text-center space-y-3">
            <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Emergency Bypass</p>
            <Button variant="destructive" className="w-full bg-red-600/90 hover:bg-red-600 border border-red-500/50 shadow-lg shadow-red-900/20" onClick={() => navigate("/report-incident")}>
              🚨 Report an Emergency Incident
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
