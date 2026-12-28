package ly.count.android.sdk.react;

import androidx.annotation.NonNull;
import com.facebook.react.uimanager.ThemedReactContext;
import com.facebook.react.views.view.ReactViewGroup;
import com.facebook.react.views.view.ReactViewManager;

/**
 * A React Native view whose texts are placeholders in recordings. It is masked before it is on the screen.
 */
public class SessionReplayMaskManager extends ReactViewManager {
    static final String NAME = "CountlySessionReplayMask";

    @NonNull
    @Override
    public String getName() {
        return NAME;
    }

    @NonNull
    @Override
    public ReactViewGroup createViewInstance(@NonNull ThemedReactContext context) {
        ReactViewGroup view = super.createViewInstance(context);
        SessionReplayLibrary.maskView(view);
        return view;
    }
}
