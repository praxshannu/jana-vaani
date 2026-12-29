package `in`.janavaani.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import `in`.janavaani.app.ui.JanaVaaniScreen
import `in`.janavaani.app.ui.JanaVaaniViewModel
import `in`.janavaani.app.ui.theme.JanaVaaniTheme

class MainActivity : ComponentActivity() {
    private val viewModel: JanaVaaniViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            JanaVaaniTheme {
                JanaVaaniScreen(viewModel = viewModel)
            }
        }
    }
}
