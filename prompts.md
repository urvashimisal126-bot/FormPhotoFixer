# Project Prompts Log

This file documents every prompt used in building **Project 2: Form Photo Fixer** (BSERC GenAI Internship, Week 2), in chronological order.

---

## Prompt 1

```text
I am building Project 2: Form Photo Fixer for my BSERC GenAI Internship, Week 2.

Act as my senior frontend developer and guide me through the project.

Before writing code:

1. Read and understand all the project requirements below.
2. Ask me up to 5 clarifying questions, one at a time.
3. Prepare a clear development plan.
4. Create a prompts.md file in the project root to document every prompt used in this project, in order. Include this initial prompt as Prompt 1.
5. Do not start coding until the planning is complete.

PROJECT REQUIREMENTS:

Build an offline web application that processes photographs and signatures for application forms.

Required features:
- Upload photograph and signature.
- At least 3 form presets with required dimensions and maximum file-size limits.
- Interactive crop tool with a face-position guide.
- Image compression to just below the selected size limit.
- Custom preset creation.
- Download processed photograph and signature.
- Show dimensions, file size and validation status.

TECHNOLOGY:
- HTML5
- CSS3
- Vanilla JavaScript
- HTML Canvas API for image processing.
- No frameworks.
- No paid APIs.
- No backend.
- No login.
- No CDN or external dependencies.
- All processing must happen locally in the browser.

DESIGN:
Create a polished, professional and modern application.
Use a responsive dashboard, clear buttons, drag-and-drop upload, image previews, progress indicators and helpful error messages.

IMPORTANT RESTRICTIONS:
- Never upload images to a server.
- Do not invent official form specifications.
- Mark unverified presets as sample presets until their official dimensions and file limits are checked.
- Preserve image proportions while cropping and resizing.
- Do not distort photographs.
- Keep code clean and explainable.

I am a beginner, so explain every major implementation decision in simple language.

Wait for my answers before proceeding.
```

---

## Prompt 2

```text
Implement Version 1 of Form Photo Fixer.

Create these files:
- index.html
- style.css
- app.js

Build:
1. Professional dashboard layout.
2. Photograph upload section.
3. Signature upload section.
4. Drag-and-drop upload.
5. Image preview for both uploads.
6. File name, original dimensions and file size.
7. Clear/remove image buttons.
8. Responsive layout.

Use local sample/demo content only where necessary.

Do not implement compression or cropping yet.

Use only HTML, CSS and vanilla JavaScript. No external dependencies.

After implementation, run the application and verify both upload controls work. Explain how the files interact.

Append this prompt to prompts.md.
```

---

## Prompt 3

```text
Now implement the image cropping functionality.

Requirements:
1. Add an interactive crop area for photographs.
2. Allow users to move and resize the crop selection.
3. Add a face-position guide showing the recommended head placement area.
4. Preserve the original image aspect ratio.
5. Add Reset Crop and Apply Crop buttons.
6. Show the cropped image in a preview.
7. Allow the user to crop the signature separately if needed.

Use HTML Canvas API for local image processing.

Do not use online image-processing APIs or external libraries.

Test cropping with landscape, portrait and large phone photographs.

Append this prompt to prompts.md.
```

---

## Prompt 4

```text
Implement the form preset functionality.

Requirements:
1. Add at least three presets.
2. Each preset must define photograph width, height and maximum file size.
3. Display the selected preset requirements clearly.
4. Add a custom preset where users can enter width, height and maximum KB.
5. Update the preview dimensions when the preset changes.
6. Keep the original aspect ratio during resizing.

IMPORTANT:
Do not invent official requirements for real application forms. Use clearly labelled demo presets initially. I will provide verified official specifications and source links for the three real forms.

Append this prompt to prompts.md.
```

---

## Prompt 5

```text
Implement image compression.

Requirements:
1. Compress the cropped and resized image using Canvas API.
2. Support JPEG output.
3. Allow adjustable image quality.
4. Automatically reduce quality until the image is below the selected maximum KB limit.
5. Aim for a file size slightly below the limit, with a safety margin.
6. Never report success if the file is still above the limit.
7. Show original size and compressed size in KB.
8. Show a clear success or failure message.
9. Preserve acceptable visual quality.

Test with large images, small images and strict file-size limits.

All processing must remain offline.

Append this prompt to prompts.md.
```

---

## Prompt 7

```text
Implement the final download functionality.

Requirements:
1. Download the processed photograph.
2. Download the processed signature.
3. Use meaningful filenames.
4. Ensure downloaded images have the correct dimensions.
5. Ensure downloaded file sizes are within the selected limits.
6. Show a success notification after downloading.
7. Prevent downloading if image validation fails.

Test the downloaded files by opening them outside the application.

Append this prompt to prompts.md.
```

---

## Prompt 8

```text
Perform a complete UI and functionality improvement pass.

Requirements:
- Professional modern interface.
- Consistent colours, typography, spacing and buttons.
- Responsive desktop and mobile layouts.
- Proper loading and error states.
- Clear image previews.
- Accessible labels and keyboard navigation.
- No external fonts, CDN, API or internet dependency.
- No broken buttons.
- No unnecessary console errors.

Check that all image processing happens locally.

Do not rewrite working features unnecessarily.

Append this prompt to prompts.md.
```
