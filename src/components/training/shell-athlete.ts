import type { AthleteShellAthlete } from "@/components/layout/athlete-shell";
import { calculateAge, getCategories } from "@/lib/categories";

/** What the athlete header needs, from an athlete row (server side). */
export function shellAthlete(a: {
  id: string;
  firstName: string;
  lastName: string;
  beltRank: string;
  dateOfBirth: string | Date;
  isActive: boolean;
  viewToken: string;
}): AthleteShellAthlete & { viewToken: string } {
  const dob = new Date(a.dateOfBirth);
  return {
    id: a.id,
    firstName: a.firstName,
    lastName: a.lastName,
    beltRank: a.beltRank,
    age: calculateAge(dob),
    categories: getCategories(dob),
    isActive: a.isActive,
    viewToken: a.viewToken,
  };
}
