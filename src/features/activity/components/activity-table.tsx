import Link from "next/link";
import { ListFilter } from "lucide-react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTimeLong } from "@/lib/format";
import { labelOf } from "@/lib/labels";
import { withParams } from "@/lib/url";
import type { AuditItem, Meta } from "@/types/api";

const linkClass = "underline-offset-4 hover:underline focus-visible:underline";

/** The log, newest first: when, who, what happened in a sentence, and links to the service and the person it concerns. */
export function ActivityTable({ items, meta }: { items: AuditItem[]; meta: Pick<Meta, "roles"> }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableCaption className="sr-only">Activity log, newest first</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>What happened</TableHead>
            <TableHead>Related</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id} className="align-top">
              <TableCell className="whitespace-nowrap text-sm">{formatDateTimeLong(item.createdAt)}</TableCell>
              <TableCell>
                {item.actor ? (
                  <>
                    <span className="flex items-center gap-1.5">
                      <Link href={`/people/${item.actor.id}`} className={`font-medium ${linkClass}`}>
                        {item.actor.name}
                      </Link>
                      <Link
                        href={withParams("/activity", { actorId: item.actor.id })}
                        className="rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Only what ${item.actor.name} did`}
                        title={`Only what ${item.actor.name} did`}
                      >
                        <ListFilter aria-hidden className="size-4" />
                      </Link>
                    </span>
                    <p className="text-sm text-muted-foreground">{labelOf(meta.roles, item.actor.role)}</p>
                  </>
                ) : (
                  <span className="text-muted-foreground">S@H</span>
                )}
              </TableCell>
              <TableCell className="min-w-64 whitespace-normal">{item.description}</TableCell>
              <TableCell className="text-sm">
                {item.service ? (
                  <p>
                    <Link href={`/services/${item.service.id}`} className={`font-medium ${linkClass}`}>
                      {item.service.code}
                    </Link>
                  </p>
                ) : null}
                {item.person ? (
                  <p>
                    <Link href={`/people/${item.person.id}`} className={linkClass}>
                      {item.person.name}
                    </Link>
                  </p>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
