# Event filters

Issue #221 adds event types and date filters to the Events view of the customer catalogue. A provider can choose Sport, Cultural, Leisure or Gastronomy when saving an event. The save RPC stores the type with the rest of the form. Older events may have no type and appear when the type filter is clear.

Select one or more types and optionally set either date boundary. An event matches if its type is among the selected types and its dates overlap the range, including the boundary days. The filters apply to catalogue cards and loaded search pages. They stay selected when switching to Activities and back. The search overview still describes all matches for the text and general filters.

To verify locally, apply the event type migration. Create two events with the same type and different dates, and a third event with a different type. In the customer catalogue, open Events and combine the event type pills (they replace the category pills while Events is open) and the date controls (they are inside the Filters panel: applied with "Apply filters", cleared with "Reset"). Verify the matching event appears and that clearing the event filters restores all three.
