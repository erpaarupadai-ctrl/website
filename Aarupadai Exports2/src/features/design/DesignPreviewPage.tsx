import React, { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, CheckCircle2, Flame, Package, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { StatCard } from "@/components/common/StatCard";
import { StatusBadge } from "@/components/common/StatusBadge";
import { NumberStepper } from "@/components/common/NumberStepper";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateIST, formatINR, formatMeters } from "@/lib/format";

export function DesignPreviewPage() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [stepperVal, setStepperVal] = useState(120);

  return (
    <div className="app-backdrop min-h-screen p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6 animate-page-in">
        <PageHeader
          eyebrow="Dev Preview • /design"
          title="Aarupadai Export Design System"
          subtitle="Coolvetica typography, #0B0B0D charcoal canvas, #E65100 dark-orange accents, and frosted glass surfaces."
          actions={
            <Link to="/">
              <Button variant="secondary">
                <ArrowLeft className="h-4 w-4" />
                Back to Welcome
              </Button>
            </Link>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Primary Glass Orange"
            value={formatINR(1234567)}
            sublabel="Indian digit grouping"
            icon={Flame}
            highlight="orange"
          />
          <StatCard
            label="Accepted Quantity"
            value={formatMeters(10077)}
            sublabel={`Date: ${formatDateIST(new Date())}`}
            icon={CheckCircle2}
            highlight="success"
          />
          <StatCard
            label="Shortage Alert"
            value={formatMeters(1446)}
            sublabel="12.55% variance flagged"
            icon={ShieldAlert}
            highlight="danger"
          />
          <StatCard
            label="Active Lots"
            value="4 Lots"
            sublabel="Standard .glass surface"
            icon={Package}
          />
        </div>

        <Tabs defaultValue="controls">
          <TabsList>
            <TabsTrigger value="controls">Buttons & Inputs</TabsTrigger>
            <TabsTrigger value="badges">Status Badges</TabsTrigger>
            <TabsTrigger value="table">Glass Table</TabsTrigger>
          </TabsList>

          <TabsContent value="controls" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Buttons, Steppers & Overlays</CardTitle>
                <CardDescription>Primary orange glow, glass secondary, 48px touch stepper</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => toast.success("Primary action triggered")}>Primary Orange</Button>
                  <Button variant="secondary">Glass Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
                    Confirm Dialog
                  </Button>
                  <Sheet>
                    <SheetTrigger asChild>
                      <Button variant="ghost">Open Sheet</Button>
                    </SheetTrigger>
                    <SheetContent>
                      <SheetHeader>
                        <SheetTitle>Glass Side Sheet</SheetTitle>
                      </SheetHeader>
                      <p className="mt-4 text-sm text-white/75">
                        Used across Master Data and Admin queues for fast editing.
                      </p>
                    </SheetContent>
                  </Sheet>
                </div>
                <NumberStepper value={stepperVal} onChange={setStepperVal} unit="m" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inputs & Selects</CardTitle>
                <CardDescription>Frosted fields with dark-orange focus ring</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input placeholder="Enter GSTIN e.g. 33AABCA1024K1Z5" />
                <Select defaultValue="ramson">
                  <SelectTrigger>
                    <SelectValue placeholder="Choose processor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ramson">Ramson Dyeing & Processing</SelectItem>
                    <SelectItem value="ksm">KSM Bleaching & Finishing</SelectItem>
                    <SelectItem value="krishna">Krishna Printing Works</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="badges">
            <Card>
              <CardHeader>
                <CardTitle>Soft Tinted Badges</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Badge>Orange Brand</Badge>
                <Badge variant="success">Success Pass</Badge>
                <Badge variant="warning">Pending Warning</Badge>
                <Badge variant="destructive">Denied Danger</Badge>
                <StatusBadge status="approved" />
                <StatusBadge status="pending_approval" />
                <StatusBadge status="override_requested" />
                <StatusBadge status="denied" />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="table">
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>PO Number</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead>Meters</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">AE/PO/2026-27/0002</TableCell>
                      <TableCell>Ramson Dyeing & Processing</TableCell>
                      <TableCell>{formatMeters(11523)}</TableCell>
                      <TableCell>
                        <StatusBadge status="approved" />
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Sample Confirmation"
          description="This demonstrates the glass-strong modal dialog with orange focus."
          destructive
          onConfirm={() => toast.info("Confirmed")}
        />
      </div>
    </div>
  );
}
