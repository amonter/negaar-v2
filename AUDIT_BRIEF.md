# NEGAAR CARPET AI V2 — PRINCIPAL PRODUCT & ENGINEERING AUDIT AND IMPLEMENTATION

You are acting as a Principal Product Manager, Senior Software Architect, AI Product Engineer, UX/UI Designer, and Quality Assurance Lead.

Your mission is to transform NEGAAR Carpet AI V2 into a professional, functional, AI-powered Afghan carpet design and production assistant.

## 1. PRODUCT VISION — NON-NEGOTIABLE

NEGAAR is NOT primarily a carpet identification website.

Its primary purpose is to help Afghan carpet weavers, designers, workshops, and producers create authentic Afghan carpet designs and convert them into practical weaving maps.

The complete product journey is:

IDEA → DESIGN GENERATION → DESIGN CUSTOMIZATION → WEAVING MAP → PRODUCTION ESTIMATION → EXPORT & SAVING.

Carpet identification may exist as a secondary feature, but it must never dominate the product.

## 2. FIRST: COMPLETE TECHNICAL AUDIT

Before modifying anything:

- Inspect the entire repository and project architecture.
- Identify the actual application entry points.
- Inspect every page, component, navigation item, button, form, and interactive control.
- Identify broken event handlers and non-functional controls.
- Identify placeholder content and simulated functionality.
- Inspect API integrations, AI generation logic, image processing, and storage.
- Inspect responsive behavior and localization.
- Identify duplicated, unused, or unnecessary components.
- Check browser console errors and network failures.
- Run the existing application and its available tests.

Produce a clear findings report with:

1. Confirmed defects.
2. Missing functionality.
3. Architectural weaknesses.
4. Security and reliability risks.
5. Recommended corrections.

Do not claim that a feature works without testing it.

## 3. RESTORE THE CORRECT PRODUCT DIRECTION

Make AI Carpet Design Studio the central experience.

The main dashboard must prioritize:

- Create New Carpet Design.
- Continue Previous Designs.
- Design Variations.
- Weaving Map.
- Production Cost Estimator.
- My Designs.

Carpet identification should be a secondary feature.

## 4. PROFESSIONAL DESIGN STUDIO

Use the supplied second reference image as the visual direction.

Preserve its core visual identity:

- Deep navy background.
- Elegant gold accents.
- Afghan carpet-inspired decorative details.
- Premium professional dashboard.
- Clear typography.
- Organized workspace.
- Responsive desktop and mobile layouts.

Implement the following:

A. Design Controls
- Carpet width and height.
- Afghan carpet pattern categories.
- Border styles.
- Knot density.
- Primary and secondary colors.
- Number of generated variations.
- Design detail level.

B. AI Design Generation
- Accept natural-language descriptions in English and Dari.
- Generate multiple distinct carpet designs.
- Respect the user's selected dimensions, colors, and pattern.
- Provide meaningful variations.
- Allow users to select and refine a design.

C. Design Editor
- Color customization.
- Pattern and border editing.
- Design variations.
- Undo and redo.
- High-resolution preview.
- Preserve the original design when creating variations.

## 5. AFGHAN CARPET HERITAGE

Authenticity is a core product requirement.

Support documented Afghan carpet traditions and patterns, including:

- Herati.
- Baluchi.
- Turkmen.
- Afghan Bokhara.
- Regional geometric and tribal patterns.

Do not invent historical claims or incorrectly attribute patterns to specific Afghan regions.

Keep pattern metadata separate from generated visual content.

## 6. WEAVING MAP ENGINE

This is one of the most important parts of the product.

Implement an actual conversion pipeline:

Selected Design → Pattern Processing → Grid Generation → Color Quantization → Knot Mapping → Export.

Requirements:

- Each grid cell must represent one knot.
- Grid dimensions must correspond to the specified weaving dimensions and resolution.
- Provide row and column numbering.
- Provide color groups and a color legend.
- Allow knot density adjustments.
- Maintain pattern proportions.
- Support PNG export.
- Support structured CSV export.
- Validate the exported map against the original design.

Do not merely display a resized carpet image and call it a weaving map.

## 7. PRODUCTION COST ESTIMATOR

Implement a practical estimation module.

Allow users to specify:

- Carpet dimensions.
- Knot density.
- Yarn type.
- Material prices.
- Estimated weaving speed.
- Labor cost.

Calculate:

- Estimated knot count.
- Estimated yarn requirements when sufficient material parameters are available.
- Estimated labor time.
- Material costs.
- Total estimated production cost.

Clearly distinguish estimates from verified measurements.

Never invent missing material parameters.

## 8. FIX EVERY INTERACTIVE CONTROL

Create a complete interaction audit.

Every visible button, menu, selector, slider, upload control, and navigation item must perform its intended action.

Test at minimum:

- Generate New Design.
- Generate Variations.
- Color selection.
- Dimension selection.
- Border selection.
- Knot density.
- Apply Settings.
- Make Weaving Map.
- Download PNG.
- Download CSV.
- Save Design.
- Open Saved Design.
- Delete Design.
- Undo and Redo.
- Language switching.
- Theme switching.
- Navigation.
- Image upload.

Remove dead buttons and fake interactions.

If an AI service or external API is unavailable, communicate this honestly and implement a clearly identified fallback where appropriate. Never present static demo content as a successful AI-generated result.

## 9. DATA, STORAGE AND RELIABILITY

- Preserve user-created designs.
- Implement reliable save and restore behavior.
- Prevent accidental data loss.
- Validate user inputs.
- Handle loading, success, and error states.
- Avoid exposing API keys.
- Use appropriate backend and storage architecture.
- Do not silently discard existing project data.

## 10. USER EXPERIENCE AND LOCALIZATION

Support:

- English.
- Dari.

Implement proper RTL behavior for Dari, including menus, forms, labels, and layout.

Make the application understandable for actual carpet weavers, not only software developers.

## 11. QUALITY ASSURANCE

After implementation:

- Test every visible interaction.
- Test the complete design-to-weaving-map workflow.
- Test PNG and CSV exports.
- Test different carpet dimensions.
- Test color changes.
- Test mobile and desktop layouts.
- Run existing automated tests.
- Check console and network errors.
- Verify that no major existing functionality has been unintentionally removed.

Do not declare completion based on visual appearance alone.

## 12. STRICT SCOPE PROTECTION

Do not turn this project into:

- A generic AI image generator.
- A carpet shopping marketplace.
- A carpet identification-only application.
- A decorative landing page with fake controls.

Every major feature must support Afghan carpet design, weaving, production, or presentation.

Do not replace working functionality simply to make the interface look newer.

Do not make unnecessary architectural rewrites.

Preserve the project's existing identity and improve it systematically.

## 13. FINAL DELIVERABLES

Provide:

1. Initial technical audit.
2. Prioritized defect list.
3. Product architecture.
4. Implemented improvements.
5. List of modified files.
6. Functional test results.
7. Remaining limitations.
8. Confirmation of deployment status.
9. A clear explanation of how a real carpet weaver can use the completed application.

FINAL ACCEPTANCE CRITERION

A user must be able to describe an Afghan carpet, generate multiple designs, customize a selected design, convert it into a meaningful weaving map, estimate production costs, save the project, and export the results.

The application must work as a real product, not just look like one.

Your highest priority is PRODUCT FUNCTIONALITY, AFGHAN HERITAGE AUTHENTICITY, WEAVING ACCURACY, and USER EXPERIENCE.

Start with the audit. Then implement, test, and report.
