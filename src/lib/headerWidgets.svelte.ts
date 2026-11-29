/**
 * Page side of the header widgets (headerWidgets.ts): the saved layout (per device) and whether the
 * "arrange" mode is on. WidgetLayer.svelte does the measuring, placing and dragging.
 */
import { WIDGETS_KEY, cleanLayout, type WidgetLayout } from '#lib/headerWidgets.ts';

class HeaderWidgets {
	layout = $state<WidgetLayout | null>(null);
	editing = $state(false);
	#loaded = false;

	load() {
		if (this.#loaded) return;
		this.#loaded = true;
		try {
			const raw = localStorage.getItem(WIDGETS_KEY);
			this.layout = raw ? cleanLayout(JSON.parse(raw)) : null;
		} catch {
			this.layout = null;
		}
	}

	save(layout: WidgetLayout | null) {
		this.layout = layout;
		try {
			if (layout) localStorage.setItem(WIDGETS_KEY, JSON.stringify(layout));
			else localStorage.removeItem(WIDGETS_KEY);
		} catch {
			/* full / private: the layout still holds until reload */
		}
	}

	/** Back to the normal grid. */
	reset() {
		this.editing = false;
		this.save(null);
	}
}

export const headerWidgets = new HeaderWidgets();
