# Orbit widget design notes

## What a glance should answer

| Surface | First question | Detail on demand |
|---|---|---|
| Cinema | What comes next? | The selected headline opens context. Care pairs the next appointment with its date and preparation. |
| Details | Which record needs action? | The latest three transactions retain ledger order. The first eligible task or habit has a Done control. A separate Map button opens history for the current tab. |
| Actions | What can I record now? | The verb and amount stay visible. The subtitle reports remaining water, completion or pending sync. |
| Lock Screen | Which app needs attention? | Show an open-task count or a care or payment cue. Leave titles, names and amounts off the Lock Screen. |

The iPhone screenshots showed that the native Map toggle occupied nearly twice the height of the neighboring controls. Scriptable chooses the system toggle appearance. Changing between two views works with an explicit Map or List action on a custom stack. Replaying a tap selects the same destination. The control stays in the header and the list retains room for three records.

A group heading describes only the visible records. Orbit keeps a positive credit-card payment neutral because the sign alone cannot establish income. It never nets entries together or silently removes a newer transfer to show an older purchase.

## Sources and decisions

- [Apple’s widget design guidelines](https://developer.apple.com/design/human-interface-guidelines/widgets) recommend focused interactions, margins and legible contrast across appearances. The first row carries the decision. Secondary information stays in its own row or view.
- [Apple’s WidgetKit interaction guide](https://developer.apple.com/documentation/widgetkit/adding-interactivity-to-widgets-and-live-activities) describes redraws after an action. The Home Screen shows queued and failed saves explicitly.
- [Scriptable WidgetStack](https://scriptable.app/docs/reference/widgetstack/) documents custom stack actions, nested control precedence and URL limits. [ListWidget](https://scriptable.app/docs/reference/listwidget/) describes system-controlled wallpaper rendering.
- The [r/Scriptable GitLab widget](https://www.reddit.com/r/Scriptable/comments/jabl9v/see_assigned_issues_todos_mrs_from_gitlab_right/) groups tasks by responsibility. Its [published implementation](https://github.com/p0fi/gitlab-stats-for-scribtable) gave each item a relevant destination. Orbit uses one labeled link per world.
- The [r/Scriptable stack alignment example](https://www.reddit.com/r/Scriptable/comments/jfuj64/center_text_in_widget_stack/) uses nested stacks and spacers for alignment. [Automators shared the code](https://talk.automators.fm/t/10137/4). In Orbit the amount and action stay at the right as labels vary.
- Reddit did not serve the discussion bodies during this review. The two examples were reviewed through [Automators](https://talk.automators.fm/t/8426/9) and their linked code. These examples illustrate individual implementation choices.
- Max Zeryck’s [Widget Blur](https://github.com/mzeryck/Widget-Blur) inspired the blank Home Screen workflow. Orbit lets the user align three frames directly. The editor softens the entire image before cropping to keep the edges continuous, then adds a shade that can be adjusted independently.

## Device checks

Try a light wallpaper, a dark wallpaper, Standard, Transparent, Wallpaper match and Wallpaper blur. Confirm that Map and List leave all three transaction rows and the footer visible. Check one long task, a visit with a memory and a queued water save. Use each website’s Open website action to check the signed-in destination. Browser screenshots and Scriptable mocks cannot reproduce the iOS font engine, wallpaper treatment or account permissions.
