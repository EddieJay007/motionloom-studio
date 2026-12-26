# MotionLoom Studio

An offline, browser-based motion graphics editor for title sequences,
interview lower thirds and animated shapes. Built for creators who need
editable motion assets without installing a full motion design suite.

**Early release: 0.1.0** · MIT · No dependencies or server-side rendering.

## Launch

[Open the hosted editor](https://eddiejay007.github.io/motionloom-studio/) or run locally:

```sh
git clone https://github.com/EddieJay007/motionloom-studio.git
cd motionloom-studio
python3 -m http.server 8000
```

Open `http://localhost:8000/` in a modern desktop browser. Alternatively,
open index.html directly; browser export support may vary. No sign-in,
uploads, tracking, third-party scripts, or internet connection required.

## Create a composition

1. Pick the Editorial opener or Interview lower third template, or edit layers in place.
2. Add text, rectangles, and ellipses, set color, dimensions and font; reorder, hide, duplicate or remove layers.
3. Set composition resolution, duration and FPS. Supports landscape, square and portrait presets.
4. Move the playhead to a time; select Position X/Y, Scale, Rotation or Opacity; enter a value and press **Set keyframe**.
5. Choose outgoing easing (linear, ease in, ease out, ease in/out, or hold).
   Select a timeline diamond to seek to that keyframe. Delete individual keys
   or clear a track to retain its current static value.
6. Preview with the transport controls. Press Space outside input fields to play/pause.
7. Save the editable JSON project. Export a PNG frame or record a silent
   video (WebM where available, MP4 fallback depending on browser codecs).

## Architecture

- **engine.js**: versioned, validated JSON model, deterministic keyframe
  sampling, frame-independent easing, track editing, composition resizing,
  duration cropping and a reusable Canvas 2D renderer.
- **app.js**: layer inspector, transport, property/keyframe editor, templates,
  timeline and file import/export.
- **index.html / style.css**: responsive, keyboard-accessible workspace.
- **tests/engine.test.js**: unit tests for validation, interpolation, easing,
  round trips, transforms, timing, key editing and draw operations.

### Project data

A project has version, name, width, height, fps, duration (seconds),
background (hex or null for transparent) and layers in back-to-front order.
Each layer has a unique id, type (text, rect or ellipse), visibility, style,
base transforms, and property tracks. A track is a sorted array of
`{t, v, ease}` keyframes. Easing is applied from a keyframe to the next.
Values before the first and after the last keyframe are held constant.
When a track has no keyframes its base property value is used.

Project imports validate dimensions, duration, IDs, keyframes, colors,
properties, sizes and strings; arbitrary scripts and remote asset URLs are
not supported. Save JSON before changing templates or closing the browser.

## Video export and transparency

Video export uses Canvas captureStream and MediaRecorder in real time.
Keep the tab visible during export. It is silent and uses browser-supported
video codecs; availability and timing vary by browser and hardware.
Transparent PNG export preserves alpha. Recorded video currently composites
transparent pixels over black; it is not an alpha-channel video export.
For a compositing workflow, use a solid chroma-key color or export PNG frames
individually.

## Tests

```sh
node tests/engine.test.js
```

The pure engine works in Node and modern browsers. For manual smoke testing,
load a template, scrub, add a layer, add two keys, export and re-import JSON,
and export a PNG or supported video. GitHub Actions runs syntax and unit tests.

## Scope and roadmap

This is a lightweight 2D motion design studio, not a full NLE or compositing
suite. No media import, audio, vector paths, masks, 3D, plugins, or frame-perfect
offline video encoding yet. Potential additions include image layers, group
transforms, undo/redo, customizable aspect ratios, bezier curves, batch PNG
sequence export, and offline frame encoding.

See [CONTRIBUTING.md](CONTRIBUTING.md). Original example graphics are
generated in Canvas; no proprietary media or assets are included.
